import React, { createContext, useContext, useEffect, useRef, useState, useMemo } from 'react';
import {
  updateFieldFn,
  updateAwarenessFn,
  setReadyStateFn,
  submitFormFn,
  heartbeatFn,
  sseStreamFn,
} from '../lib/collab.server';

export interface Participant {
  userToken: string;
  userName: string;
  color: string;
  role: 'editor' | 'supervisor';
  isReady?: boolean;
}

export interface AwarenessState {
  userToken: string;
  userName: string;
  color: string;
  focusedField: string | null;
}

export interface CollabContextValue {
  sessionId: string;
  userToken: string;
  userName: string;
  userColor: string;
  role: 'editor' | 'supervisor';
  formData: Record<string, any>;
  updateField: (name: string, value: any) => Promise<void>;
  setFocus: (fieldName: string | null) => void;
  awarenessStates: Map<string, AwarenessState>;
  participants: Participant[];
  submitMode: 'any' | 'consensus';
  readyStates: Map<string, boolean>;
  setReady: (isReady: boolean) => void;
  canSubmit: boolean;
  submitForm: () => Promise<Record<string, any>>;
  isConnected: boolean;
}

export const CollabContext = createContext<CollabContextValue | null>(null);

export function useCollab() {
  const context = useContext(CollabContext);
  if (!context) {
    throw new Error('useCollab must be used within CollaborativeProvider');
  }
  return context;
}

interface CollaborativeProviderProps {
  sessionId: string;
  userToken: string;
  children: React.ReactNode;
}

export function CollaborativeProvider({
  sessionId,
  userToken,
  children,
}: CollaborativeProviderProps) {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [awarenessStates, setAwarenessStates] = useState<Map<string, AwarenessState>>(new Map());
  const [readyStates, setReadyStates] = useState<Map<string, boolean>>(new Map());
  const [submitMode, setSubmitMode] = useState<'any' | 'consensus'>('any');
  const [isConnected, setIsConnected] = useState(false);
  const [myInfo, setMyInfo] = useState<Participant | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const localTimestamps = useRef<Record<string, number>>({});

  // Initialize SSE connection
  useEffect(() => {
    console.log(`[Client] Connecting to SSE for session ${sessionId}`);

    // Connect to SSE using the server function
    const connectSSE = async () => {
      try {
        const response = await sseStreamFn({
          data: {
            sessionId,
            userToken,
          },
        });

        if (!response.ok) {
          console.error('[Client] SSE connection failed:', response.statusText);
          setIsConnected(false);
          return;
        }

        setIsConnected(true);

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();

        if (!reader) {
          console.error('[Client] No reader available');
          return;
        }

        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            console.log('[Client] SSE stream ended');
            setIsConnected(false);
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith(':')) continue; // Skip comments

            const eventMatch = line.match(/^event: (.+)\n/);
            const dataMatch = line.match(/^data: (.+)$/m);

            if (eventMatch && dataMatch) {
              const eventType = eventMatch[1];
              const eventData = JSON.parse(dataMatch[1]);
              handleSSEEvent(eventType, eventData);
            } else if (dataMatch && !eventMatch) {
              // No event type, default to 'message'
              const eventData = JSON.parse(dataMatch[1]);
              handleSSEEvent(eventData.type, eventData);
            }
          }
        }
      } catch (error) {
        console.error('[Client] SSE connection error:', error);
        setIsConnected(false);

        // Retry connection after 3 seconds
        setTimeout(connectSSE, 3000);
      }
    };

    connectSSE();

    return () => {
      setIsConnected(false);
      // Clean up connection if needed
    };
  }, [sessionId, userToken]);

  // Handle SSE events
  const handleSSEEvent = (eventType: string, data: any) => {
    console.log(`[Client] Received SSE event: ${eventType}`, data);

    switch (eventType) {
      case 'initial-state':
        setFormData(data.formData || {});
        setParticipants(data.participants || []);
        setSubmitMode(data.submitMode || 'any');

        // Set my info
        const me = data.participants?.find((p: Participant) => p.userToken === userToken);
        if (me) setMyInfo(me);

        // Set awareness states
        const awarenessMap = new Map<string, AwarenessState>();
        data.participants?.forEach((p: Participant) => {
          const awareness = data.awarenessStates?.find((a: any) => a.userToken === p.userToken);
          awarenessMap.set(p.userToken, {
            userToken: p.userToken,
            userName: p.userName,
            color: p.color,
            focusedField: awareness?.focusedField || null,
          });
        });
        setAwarenessStates(awarenessMap);

        // Set ready states
        const readyMap = new Map<string, boolean>();
        data.participants?.forEach((p: Participant) => {
          readyMap.set(p.userToken, p.isReady || false);
        });
        setReadyStates(readyMap);
        break;

      case 'field-update':
        // Only update if timestamp is newer
        if (data.timestamp > (localTimestamps.current[data.field] || 0)) {
          setFormData((prev) => ({ ...prev, [data.field]: data.value }));
          localTimestamps.current[data.field] = data.timestamp;
        }
        break;

      case 'awareness-change':
        console.log('[Client] Awareness change:', {
          userToken: data.userToken,
          userName: data.userName,
          focusedField: data.focusedField,
          myToken: userToken,
        });
        setAwarenessStates((prev) => {
          const newMap = new Map(prev);
          newMap.set(data.userToken, {
            userToken: data.userToken,
            userName: data.userName,
            color: data.color,
            focusedField: data.focusedField,
          });
          console.log('[Client] Updated awareness states:', Array.from(newMap.entries()));
          return newMap;
        });
        break;

      case 'participant-join':
        setParticipants((prev) => {
          // Check if already exists
          if (prev.some((p) => p.userToken === data.participant.userToken)) {
            return prev;
          }
          return [...prev, data.participant];
        });

        setAwarenessStates((prev) => {
          const newMap = new Map(prev);
          newMap.set(data.participant.userToken, {
            userToken: data.participant.userToken,
            userName: data.participant.userName,
            color: data.participant.color,
            focusedField: null,
          });
          return newMap;
        });

        setReadyStates((prev) => {
          const newMap = new Map(prev);
          newMap.set(data.participant.userToken, false);
          return newMap;
        });
        break;

      case 'participant-leave':
        setParticipants((prev) => prev.filter((p) => p.userToken !== data.userToken));
        setAwarenessStates((prev) => {
          const newMap = new Map(prev);
          newMap.delete(data.userToken);
          return newMap;
        });
        setReadyStates((prev) => {
          const newMap = new Map(prev);
          newMap.delete(data.userToken);
          return newMap;
        });
        break;

      case 'ready-state-change':
        setReadyStates((prev) => {
          const newMap = new Map(prev);
          newMap.set(data.userToken, data.isReady);
          return newMap;
        });
        break;

      case 'submit-triggered':
        console.log('[Client] Form submitted by', data.submittedBy);
        // The form submission is handled by the submitForm function
        break;

      case 'session-closed':
        console.log('[Client] Session closed');
        setIsConnected(false);
        break;
    }
  };

  // Heartbeat every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      heartbeatFn({ data: { sessionId, userToken } }).catch((error) => {
        console.error('[Client] Heartbeat failed:', error);
      });
    }, 30000);

    return () => clearInterval(interval);
  }, [sessionId, userToken]);

  // Update field
  const updateField = async (name: string, value: any) => {
    // Optimistic update
    setFormData((prev) => ({ ...prev, [name]: value }));
    localTimestamps.current[name] = Date.now();

    try {
      await updateFieldFn({ data: { sessionId, userToken, field: name, value } });
    } catch (error) {
      console.error('[Client] Failed to update field:', error);
      // Revert optimistic update on error
      setFormData((prev) => {
        const newData = { ...prev };
        delete newData[name];
        return newData;
      });
    }
  };

  // Set focus
  const setFocus = (fieldName: string | null) => {
    console.log('[Client] Setting focus:', { fieldName, userToken, sessionId });
    updateAwarenessFn({ data: { sessionId, userToken, focusedField: fieldName } }).catch(
      (error) => {
        console.error('[Client] Failed to update awareness:', error);
      }
    );
  };

  // Set ready
  const setReady = (isReady: boolean) => {
    setReadyStateFn({ data: { sessionId, userToken, isReady } }).catch((error) => {
      console.error('[Client] Failed to set ready state:', error);
    });
  };

  // Submit form
  const submitForm = async (): Promise<Record<string, any>> => {
    try {
      const result = await submitFormFn({ data: { sessionId, userToken } });
      return result.formData;
    } catch (error) {
      console.error('[Client] Failed to submit form:', error);
      throw error;
    }
  };

  // Calculate canSubmit
  const canSubmit = useMemo(() => {
    if (myInfo?.role === 'supervisor') return false;

    if (submitMode === 'any') {
      return true;
    }

    // Consensus mode - all editors must be ready
    const editors = participants.filter((p) => p.role === 'editor');
    return editors.every((p) => readyStates.get(p.userToken) === true);
  }, [submitMode, participants, readyStates, myInfo]);

  const value: CollabContextValue = {
    sessionId,
    userToken,
    userName: myInfo?.userName || 'Unknown',
    userColor: myInfo?.color || '#ccc',
    role: myInfo?.role || 'editor',
    formData,
    updateField,
    setFocus,
    awarenessStates,
    participants,
    submitMode,
    readyStates,
    setReady,
    canSubmit,
    submitForm,
    isConnected,
  };

  return <CollabContext.Provider value={value}>{children}</CollabContext.Provider>;
}
