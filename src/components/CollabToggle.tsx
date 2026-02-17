import React, { useState } from 'react';
import { useNavigate, useLocation } from '@tanstack/react-router';
import { createSessionFn, joinSessionFn } from '../lib/collab.server';

interface CollabToggleProps {
  submitMode?: 'any' | 'consensus';
}

export function CollabToggle({ submitMode = 'any' }: CollabToggleProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isStarting, setIsStarting] = useState(false);
  const [selectedMode, setSelectedMode] = useState<'any' | 'consensus'>(submitMode);

  const startCollab = async () => {
    setIsStarting(true);
    try {
      const currentRoute = location.pathname;

      // Create session
      const { sessionId, inviteToken } = await createSessionFn({
        data: {
          formRoute: currentRoute,
          submitMode: selectedMode,
        },
      });

      console.log('[CollabToggle] Created session:', sessionId);

      // Auto-join as first participant
      const { userToken, userName, userColor } = await joinSessionFn({
        data: {
          inviteToken,
          userName: 'Host',
        },
      });

      console.log('[CollabToggle] Joined as host:', userName);

      // Store user token in sessionStorage
      sessionStorage.setItem(`collab-token-${sessionId}`, userToken);
      sessionStorage.setItem(`collab-invite-${sessionId}`, inviteToken);

      // Navigate to same route with collab param
      navigate({
        to: currentRoute as any,
        search: { collab: sessionId },
      });
    } catch (error: any) {
      console.error('[CollabToggle] Failed to start collaboration:', error);
      alert(`Failed to start collaboration: ${error.message}`);
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div
      style={{
        background: '#eff6ff',
        padding: '15px',
        borderRadius: '8px',
        border: '1px solid #bfdbfe',
        marginBottom: '20px',
      }}
    >
      <h3 style={{ margin: '0 0 10px 0', fontSize: '16px', color: '#1e40af' }}>
        Collaborative Mode
      </h3>

      <p style={{ fontSize: '13px', color: '#3b82f6', margin: '0 0 15px 0' }}>
        Start a collaborative session to work on this form with others in real-time.
      </p>

      <div style={{ marginBottom: '15px' }}>
        <label style={{ display: 'block', fontSize: '13px', fontWeight: '500', marginBottom: '8px' }}>
          Submit Mode:
        </label>
        <div style={{ display: 'flex', gap: '10px' }}>
          <label style={{ display: 'flex', alignItems: 'center', fontSize: '13px', cursor: 'pointer' }}>
            <input
              type="radio"
              name="submitMode"
              value="any"
              checked={selectedMode === 'any'}
              onChange={() => setSelectedMode('any')}
              style={{ marginRight: '5px' }}
            />
            Any user can submit
          </label>
          <label style={{ display: 'flex', alignItems: 'center', fontSize: '13px', cursor: 'pointer' }}>
            <input
              type="radio"
              name="submitMode"
              value="consensus"
              checked={selectedMode === 'consensus'}
              onChange={() => setSelectedMode('consensus')}
              style={{ marginRight: '5px' }}
            />
            All users must be ready
          </label>
        </div>
      </div>

      <button
        onClick={startCollab}
        disabled={isStarting}
        style={{
          padding: '10px 20px',
          fontSize: '14px',
          fontWeight: '500',
          borderRadius: '6px',
          border: 'none',
          background: isStarting ? '#9ca3af' : '#3b82f6',
          color: '#fff',
          cursor: isStarting ? 'not-allowed' : 'pointer',
          transition: 'all 0.2s',
        }}
        type="button"
      >
        {isStarting ? 'Starting...' : 'Start Collaborative Session'}
      </button>
    </div>
  );
}
