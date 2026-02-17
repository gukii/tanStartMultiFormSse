import { createServerFn } from '@tanstack/react-start';
import { nanoid } from 'nanoid';
import { db } from '../db/client';
import { collabSessions, collabParticipants, collabFormState, collabAwareness, collabInvites } from '../../drizzle/schema';
import { eq, and } from 'drizzle-orm';
import { SessionManager } from './session-manager';

// Color palette for users
const COLORS = [
  '#ff6b6b', // red
  '#4ecdc4', // teal
  '#45b7d1', // blue
  '#ffd93d', // yellow
  '#95e1d3', // mint
  '#f38181', // pink
  '#aa96da', // purple
  '#fcbad3', // light pink
  '#a8e6cf', // light green
];

// Helper to generate readable session ID
function generateSessionId(): string {
  const adjectives = ['swift', 'clever', 'bright', 'calm', 'bold', 'quick', 'wise', 'kind'];
  const nouns = ['fox', 'bear', 'hawk', 'deer', 'wolf', 'seal', 'dove', 'lynx'];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 1000);
  return `${adj}-${noun}-${num}`;
}

// Helper to assign random color
function assignColor(): string {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

// Helper to validate participant access
async function validateParticipant(sessionId: string, userToken: string) {
  const participant = await db.query.collabParticipants.findFirst({
    where: and(
      eq(collabParticipants.sessionId, sessionId),
      eq(collabParticipants.userToken, userToken)
    ),
  });

  if (!participant) {
    throw new Error('Unauthorized: Participant not found');
  }

  // Update last seen
  await db.update(collabParticipants)
    .set({ lastSeenAt: new Date() })
    .where(and(
      eq(collabParticipants.sessionId, sessionId),
      eq(collabParticipants.userToken, userToken)
    ));

  return participant;
}

// Create a new collaboration session
export const createSessionFn = createServerFn({
  method: 'POST',
}).handler(async (ctx) => {
  const data = ctx.data as { formRoute: string; submitMode: 'any' | 'consensus' };

  if (!data.formRoute) throw new Error('formRoute is required');
  if (!['any', 'consensus'].includes(data.submitMode)) {
    throw new Error('submitMode must be "any" or "consensus"');
  }

  const sessionId = generateSessionId();
  const inviteToken = nanoid();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours

  // Create session
  await db.insert(collabSessions).values({
    id: sessionId,
    formRoute: data.formRoute,
    submitMode: data.submitMode,
    createdAt: now,
    expiresAt: expiresAt,
    isActive: true,
  });

  // Create initial invite token
  await db.insert(collabInvites).values({
    token: inviteToken,
    sessionId,
    createdBy: 'system',
    createdAt: now,
    expiresAt: null,
    maxUses: null,
    useCount: 0,
    isRevoked: false,
  });

  console.log(`[Server] Created session ${sessionId} for route ${data.formRoute}`);

  return { sessionId, inviteToken };
});

// Join a session via invite token
export const joinSessionFn = createServerFn({
  method: 'POST',
}).handler(async (ctx) => {
  const data = ctx.data as { inviteToken: string; userName?: string; role?: 'editor' | 'supervisor' };

  if (!data.inviteToken) throw new Error('inviteToken is required');

  // Validate invite token
  const invite = await db.query.collabInvites.findFirst({
    where: eq(collabInvites.token, data.inviteToken),
  });

  if (!invite) {
    throw new Error('Invalid invite token');
  }

  if (invite.isRevoked) {
    throw new Error('Invite token has been revoked');
  }

  if (invite.expiresAt && new Date() > invite.expiresAt) {
    throw new Error('Invite token has expired');
  }

  if (invite.maxUses !== null && invite.useCount >= invite.maxUses) {
    throw new Error('Invite token has reached maximum uses');
  }

  // Check if session is active
  const session = await db.query.collabSessions.findFirst({
    where: eq(collabSessions.id, invite.sessionId),
  });

  if (!session || !session.isActive) {
    throw new Error('Session is not active');
  }

  // Generate user token and assign color
  const userToken = nanoid();
  const userColor = assignColor();
  const userName = data.userName || `User-${Math.floor(Math.random() * 1000)}`;
  const role = data.role || 'editor';
  const now = new Date();

  // Create participant
  await db.insert(collabParticipants).values({
    sessionId: invite.sessionId,
    userToken,
    userName,
    userColor,
    role,
    joinedAt: now,
    lastSeenAt: now,
    isReady: false,
  });

  // Initialize awareness state
  await db.insert(collabAwareness).values({
    sessionId: invite.sessionId,
    userToken,
    focusedField: null,
    updatedAt: now,
  });

  // Increment invite use count
  await db.update(collabInvites)
    .set({ useCount: invite.useCount + 1 })
    .where(eq(collabInvites.token, data.inviteToken));

  console.log(`[Server] User ${userName} (${userToken}) joined session ${invite.sessionId}`);

  // Broadcast participant-join event
  await SessionManager.broadcast(invite.sessionId, {
    type: 'participant-join',
    participant: { userToken, userName, color: userColor, role },
  });

  return {
    sessionId: invite.sessionId,
    userToken,
    userName,
    userColor,
    role,
  };
});

// Update a field value
export const updateFieldFn = createServerFn({
  method: 'POST',
}).handler(async (ctx) => {
  const data = ctx.data as { sessionId: string; userToken: string; field: string; value: any };

  if (!data.sessionId || !data.userToken || !data.field) {
    throw new Error('sessionId, userToken, and field are required');
  }

  // Validate participant
  const participant = await validateParticipant(data.sessionId, data.userToken);

  if (participant.role === 'supervisor') {
    throw new Error('Supervisors cannot edit fields');
  }

  const now = new Date();
  const fieldValue = JSON.stringify(data.value);

  // Check if field exists
  const existingField = await db.query.collabFormState.findFirst({
    where: and(
      eq(collabFormState.sessionId, data.sessionId),
      eq(collabFormState.fieldName, data.field)
    ),
  });

  if (existingField) {
    // Update existing field
    await db.update(collabFormState)
      .set({
        fieldValue,
        updatedBy: data.userToken,
        updatedAt: now,
      })
      .where(and(
        eq(collabFormState.sessionId, data.sessionId),
        eq(collabFormState.fieldName, data.field)
      ));
  } else {
    // Insert new field
    await db.insert(collabFormState).values({
      sessionId: data.sessionId,
      fieldName: data.field,
      fieldValue,
      updatedBy: data.userToken,
      updatedAt: now,
    });
  }

  // Broadcast field-update event
  await SessionManager.broadcast(data.sessionId, {
    type: 'field-update',
    field: data.field,
    value: data.value,
    updatedBy: data.userToken,
    timestamp: now.getTime(),
  });

  return { success: true, timestamp: now.getTime() };
});

// Update awareness (focus/blur)
export const updateAwarenessFn = createServerFn({
  method: 'POST',
}).handler(async (ctx) => {
  const data = ctx.data as { sessionId: string; userToken: string; focusedField: string | null };

  if (!data.sessionId || !data.userToken) {
    throw new Error('sessionId and userToken are required');
  }

  // Validate participant
  const participant = await validateParticipant(data.sessionId, data.userToken);

  const now = new Date();

  // Update awareness
  await db.update(collabAwareness)
    .set({
      focusedField: data.focusedField,
      updatedAt: now,
    })
    .where(and(
      eq(collabAwareness.sessionId, data.sessionId),
      eq(collabAwareness.userToken, data.userToken)
    ));

  // Broadcast awareness-change event
  console.log('[Server] Broadcasting awareness change:', {
    userToken: data.userToken,
    userName: participant.userName,
    focusedField: data.focusedField,
    sessionId: data.sessionId,
  });

  await SessionManager.broadcast(data.sessionId, {
    type: 'awareness-change',
    userToken: data.userToken,
    userName: participant.userName,
    color: participant.userColor,
    focusedField: data.focusedField,
  });

  return { success: true };
});

// Set ready state (for consensus mode)
export const setReadyStateFn = createServerFn({
  method: 'POST',
}).handler(async (ctx) => {
  const data = ctx.data as { sessionId: string; userToken: string; isReady: boolean };

  if (!data.sessionId || !data.userToken) {
    throw new Error('sessionId and userToken are required');
  }

  // Validate participant
  await validateParticipant(data.sessionId, data.userToken);

  // Update ready state
  await db.update(collabParticipants)
    .set({ isReady: data.isReady })
    .where(and(
      eq(collabParticipants.sessionId, data.sessionId),
      eq(collabParticipants.userToken, data.userToken)
    ));

  // Broadcast ready-state-change event
  await SessionManager.broadcast(data.sessionId, {
    type: 'ready-state-change',
    userToken: data.userToken,
    isReady: data.isReady,
  });

  return { success: true };
});

// Submit form
export const submitFormFn = createServerFn({
  method: 'POST',
}).handler(async (ctx) => {
  const data = ctx.data as { sessionId: string; userToken: string };

  if (!data.sessionId || !data.userToken) {
    throw new Error('sessionId and userToken are required');
  }

  // Validate participant
  const participant = await validateParticipant(data.sessionId, data.userToken);

  if (participant.role === 'supervisor') {
    throw new Error('Supervisors cannot submit forms');
  }

  // Get session
  const session = await db.query.collabSessions.findFirst({
    where: eq(collabSessions.id, data.sessionId),
  });

  if (!session) {
    throw new Error('Session not found');
  }

  // Check submit permission
  if (session.submitMode === 'consensus') {
    // All participants must be ready
    const participants = await db.query.collabParticipants.findMany({
      where: and(
        eq(collabParticipants.sessionId, data.sessionId),
        eq(collabParticipants.role, 'editor')
      ),
    });

    const allReady = participants.every(p => p.isReady);
    if (!allReady) {
      throw new Error('Not all participants are ready');
    }
  }

  // Get all form data
  const formStateRows = await db.query.collabFormState.findMany({
    where: eq(collabFormState.sessionId, data.sessionId),
  });

  const formData: Record<string, any> = {};
  for (const row of formStateRows) {
    try {
      formData[row.fieldName] = JSON.parse(row.fieldValue || 'null');
    } catch (error) {
      formData[row.fieldName] = row.fieldValue;
    }
  }

  // Mark session as inactive
  await db.update(collabSessions)
    .set({ isActive: false })
    .where(eq(collabSessions.id, data.sessionId));

  // Broadcast submit-triggered event
  await SessionManager.broadcast(data.sessionId, {
    type: 'submit-triggered',
    submittedBy: data.userToken,
  });

  // Close all connections
  await SessionManager.closeSession(data.sessionId);

  console.log(`[Server] Session ${data.sessionId} submitted by ${participant.userName}`);

  return { formData };
});

// Heartbeat to keep connection alive
export const heartbeatFn = createServerFn({
  method: 'POST',
}).handler(async (ctx) => {
  const data = ctx.data as { sessionId: string; userToken: string };

  if (!data.sessionId || !data.userToken) {
    throw new Error('sessionId and userToken are required');
  }

  // Just validate and update last seen
  await validateParticipant(data.sessionId, data.userToken);
  return { success: true };
});

// Get initial session state (for new connections)
export const getSessionStateFn = createServerFn({
  method: 'GET',
}).handler(async (ctx) => {
  const data = ctx.data as { sessionId: string; userToken: string };

  if (!data.sessionId || !data.userToken) {
    throw new Error('sessionId and userToken are required');
  }

  // Validate participant
  await validateParticipant(data.sessionId, data.userToken);

  // Get session
  const session = await db.query.collabSessions.findFirst({
    where: eq(collabSessions.id, data.sessionId),
  });

  // Get all participants
  const participants = await db.query.collabParticipants.findMany({
    where: eq(collabParticipants.sessionId, data.sessionId),
  });

  // Get form state
  const formStateRows = await db.query.collabFormState.findMany({
    where: eq(collabFormState.sessionId, data.sessionId),
  });

  const formData: Record<string, any> = {};
  for (const row of formStateRows) {
    try {
      formData[row.fieldName] = JSON.parse(row.fieldValue || 'null');
    } catch (error) {
      formData[row.fieldName] = row.fieldValue;
    }
  }

  // Get awareness states
  const awarenessStates = await db.query.collabAwareness.findMany({
    where: eq(collabAwareness.sessionId, data.sessionId),
  });

  return {
    session,
    participants,
    formData,
    awarenessStates,
  };
});

// SSE streaming endpoint
export const sseStreamFn = createServerFn({ method: 'GET' }).handler(async (ctx) => {
  const { sessionId, userToken } = ctx.data as { sessionId: string; userToken: string };

  console.log(`[SSE] Connection request for session ${sessionId}, userToken: ${userToken}`);

  if (!sessionId || !userToken) {
    return new Response('Missing sessionId or userToken', { status: 400 });
  }

  const request = ctx.request;

  // Validate participant
  const participant = await db.query.collabParticipants.findFirst({
    where: and(
      eq(collabParticipants.sessionId, sessionId),
      eq(collabParticipants.userToken, userToken)
    ),
  });

  if (!participant) {
    return new Response('Unauthorized: Participant not found', { status: 401 });
  }

  // Check session is active
  const session = await db.query.collabSessions.findFirst({
    where: eq(collabSessions.id, sessionId),
  });

  if (!session || !session.isActive) {
    return new Response('Session not found or inactive', { status: 404 });
  }

  // Get initial state
  const formStateRows = await db.query.collabFormState.findMany({
    where: eq(collabFormState.sessionId, sessionId),
  });

  const formData: Record<string, any> = {};
  for (const row of formStateRows) {
    try {
      formData[row.fieldName] = JSON.parse(row.fieldValue || 'null');
    } catch (error) {
      formData[row.fieldName] = row.fieldValue;
    }
  }

  const participants = await db.query.collabParticipants.findMany({
    where: eq(collabParticipants.sessionId, sessionId),
  });

  const awarenessStates = await db.query.collabAwareness.findMany({
    where: eq(collabAwareness.sessionId, sessionId),
  });

  // Build initial state event
  const initialState = {
    type: 'initial-state',
    formData,
    participants: participants.map((p: any) => ({
      userToken: p.userToken,
      userName: p.userName,
      color: p.userColor,
      role: p.role,
      isReady: p.isReady,
    })),
    awarenessStates: awarenessStates.map((a: any) => ({
      userToken: a.userToken,
      focusedField: a.focusedField,
    })),
    submitMode: session?.submitMode,
  };

  // Create SSE stream
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // Track this connection
      const writer = {
        write: async (data: Uint8Array) => {
          controller.enqueue(data);
        },
        close: async () => {
          controller.close();
        },
      };

      SessionManager.addConnection(sessionId, writer as any);

      console.log(`[SSE] Connected to session ${sessionId}`);

      // Send initial state as first SSE event
      const initialEvent = `event: initial-state\ndata: ${JSON.stringify(initialState)}\n\n`;
      controller.enqueue(encoder.encode(initialEvent));

      // Send keepalive comments every 30 seconds
      const keepaliveInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': keepalive\n\n'));
        } catch (error) {
          clearInterval(keepaliveInterval);
        }
      }, 30000);

      // Cleanup function
      const cleanup = () => {
        clearInterval(keepaliveInterval);
        SessionManager.removeConnection(sessionId, writer as any);
      };

      // Handle client disconnect
      request.signal?.addEventListener('abort', () => {
        console.log(`[SSE] Client aborted connection for session ${sessionId}`);
        cleanup();
      });
    },

    cancel() {
      console.log(`[SSE] Stream cancelled for session ${sessionId}`);
    },
  });

  // Return SSE response
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
});
