import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, useEffect } from 'react';
import { joinSessionFn } from '../../lib/collab.server';
import { createServerFn } from '@tanstack/react-start';
import { db } from '../../db/client';
import { collabInvites, collabSessions } from '../../../drizzle/schema';
import { eq } from 'drizzle-orm';

// Server function to validate invite
const validateInviteFn = createServerFn({ method: 'GET' }).handler(async (ctx) => {
  const { invite } = ctx.data as { invite: string };

  if (!invite) {
    throw new Error('No invite token provided');
  }

  // Validate invite token
  const inviteRecord = await db.query.collabInvites.findFirst({
    where: eq(collabInvites.token, invite),
  });

  if (!inviteRecord) {
    throw new Error('Invalid invite token');
  }

  if (inviteRecord.isRevoked) {
    throw new Error('Invite token has been revoked');
  }

  if (inviteRecord.expiresAt && new Date() > inviteRecord.expiresAt) {
    throw new Error('Invite token has expired');
  }

  if (inviteRecord.maxUses !== null && inviteRecord.useCount >= inviteRecord.maxUses) {
    throw new Error('Invite token has reached maximum uses');
  }

  // Get session
  const session = await db.query.collabSessions.findFirst({
    where: eq(collabSessions.id, inviteRecord.sessionId),
  });

  if (!session || !session.isActive) {
    throw new Error('Session is not active');
  }

  return {
    session,
    inviteToken: invite,
  };
});

export const Route = createFileRoute('/collab/join')({
  component: JoinSession,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      invite: (search.invite as string) || '',
    };
  },
});

function JoinSession() {
  const search = Route.useSearch();
  const [session, setSession] = useState<any>(null);
  const [inviteToken, setInviteToken] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [userName, setUserName] = useState('');
  const [role, setRole] = useState<'editor' | 'supervisor'>('editor');
  const [isJoining, setIsJoining] = useState(false);
  const navigate = useNavigate();

  // Load and validate invite on mount
  useEffect(() => {
    const loadInvite = async () => {
      try {
        const { invite } = search;
        if (!invite) {
          setError('No invite token provided');
          setIsLoading(false);
          return;
        }

        const data = await validateInviteFn({ data: { invite } });
        setSession(data.session);
        setInviteToken(data.inviteToken);
      } catch (err: any) {
        setError(err.message || 'Failed to validate invite');
      } finally {
        setIsLoading(false);
      }
    };

    loadInvite();
  }, [search]);

  const handleJoin = async () => {
    if (!userName.trim()) {
      alert('Please enter your name');
      return;
    }

    setIsJoining(true);
    try {
      const { sessionId, userToken, userColor } = await joinSessionFn({
        data: { inviteToken, userName: userName.trim(), role },
      });

      console.log('[Join] Joined session:', sessionId, 'as', userName);

      // Store user token in sessionStorage
      sessionStorage.setItem(`collab-token-${sessionId}`, userToken);

      // Navigate to the form route with session params
      navigate({
        to: session.formRoute as any,
        search: { collab: sessionId },
      });
    } catch (error: any) {
      console.error('[Join] Failed to join session:', error);
      alert(`Failed to join session: ${error.message}`);
    } finally {
      setIsJoining(false);
    }
  };

  if (isLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f9fafb',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '16px', color: '#6b7280' }}>Loading...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f9fafb',
          padding: '20px',
        }}
      >
        <div
          style={{
            maxWidth: '500px',
            width: '100%',
            background: '#fff',
            padding: '30px',
            borderRadius: '12px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
            textAlign: 'center',
          }}
        >
          <h1 style={{ margin: '0 0 10px 0', fontSize: '24px', color: '#dc2626' }}>Error</h1>
          <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#6b7280' }}>{error}</p>
          <button
            onClick={() => navigate({ to: '/' })}
            style={{
              padding: '10px 20px',
              fontSize: '14px',
              borderRadius: '6px',
              border: 'none',
              background: '#3b82f6',
              color: '#fff',
              cursor: 'pointer',
            }}
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f9fafb',
        padding: '20px',
      }}
    >
      <div
        style={{
          maxWidth: '500px',
          width: '100%',
          background: '#fff',
          padding: '30px',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
        }}
      >
        <h1 style={{ margin: '0 0 10px 0', fontSize: '24px', color: '#111827' }}>
          Join Collaborative Session
        </h1>

        <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#6b7280' }}>
          You've been invited to collaborate on: <strong>{session?.formRoute}</strong>
        </p>

        <div style={{ marginBottom: '20px' }}>
          <label
            htmlFor="userName"
            style={{
              display: 'block',
              fontSize: '14px',
              fontWeight: '500',
              marginBottom: '8px',
              color: '#374151',
            }}
          >
            Your Name
          </label>
          <input
            id="userName"
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            placeholder="Enter your name"
            style={{
              width: '100%',
              padding: '10px 12px',
              fontSize: '14px',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              boxSizing: 'border-box',
            }}
            autoFocus
          />
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '8px' }}>
            Join As:
          </label>
          <div style={{ display: 'flex', gap: '15px' }}>
            <label style={{ display: 'flex', alignItems: 'center', fontSize: '14px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="role"
                value="editor"
                checked={role === 'editor'}
                onChange={() => setRole('editor')}
                style={{ marginRight: '5px' }}
              />
              Editor (can edit and submit)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', fontSize: '14px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="role"
                value="supervisor"
                checked={role === 'supervisor'}
                onChange={() => setRole('supervisor')}
                style={{ marginRight: '5px' }}
              />
              Supervisor (read-only)
            </label>
          </div>
        </div>

        <button
          onClick={handleJoin}
          disabled={isJoining || !userName.trim()}
          style={{
            width: '100%',
            padding: '12px 24px',
            fontSize: '16px',
            fontWeight: '500',
            borderRadius: '6px',
            border: 'none',
            background: isJoining || !userName.trim() ? '#9ca3af' : '#3b82f6',
            color: '#fff',
            cursor: isJoining || !userName.trim() ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s',
          }}
          type="button"
        >
          {isJoining ? 'Joining...' : 'Join Session'}
        </button>
      </div>
    </div>
  );
}
