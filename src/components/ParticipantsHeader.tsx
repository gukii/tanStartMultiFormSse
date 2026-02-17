import React from 'react';
import { useCollab } from './CollaborativeProvider';

export function ParticipantsHeader() {
  const { participants, sessionId, submitMode, readyStates, isConnected, userToken } = useCollab();

  const readyCount = Array.from(readyStates.values()).filter(Boolean).length;
  const totalEditors = participants.filter((p) => p.role === 'editor').length;

  return (
    <div
      style={{
        background: isConnected ? '#f0f9ff' : '#fee',
        padding: '15px 20px',
        borderRadius: '8px',
        marginBottom: '20px',
        border: `1px solid ${isConnected ? '#0ea5e9' : '#fca5a5'}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <span
              style={{
                display: 'inline-block',
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: isConnected ? '#10b981' : '#ef4444',
              }}
            />
            <span style={{ fontSize: '12px', color: '#666' }}>
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>

          <div style={{ fontSize: '13px', color: '#555' }}>
            <strong>Session:</strong> {sessionId}
          </div>

          {submitMode === 'consensus' && (
            <div style={{ fontSize: '13px', color: '#555' }}>
              <strong>Ready:</strong> {readyCount}/{totalEditors}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', color: '#666', marginRight: '5px' }}>
            Collaborators:
          </span>
          {participants.map((p) => {
            const isMe = p.userToken === userToken;
            return (
              <div
                key={p.userToken}
                style={{
                  position: 'relative',
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: p.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  color: '#fff',
                  cursor: 'pointer',
                  border: isMe ? '4px solid #000' : '2px solid #fff',
                  boxShadow: isMe
                    ? '0 0 0 2px #fff, 0 4px 8px rgba(0,0,0,0.2)'
                    : '0 2px 4px rgba(0,0,0,0.1)',
                  transform: isMe ? 'scale(1.1)' : 'scale(1)',
                  transition: 'all 0.2s ease',
                }}
                title={`${p.userName} (${p.role})${isMe ? ' - YOU' : ''}`}
              >
                {p.userName.charAt(0).toUpperCase()}
              {p.role === 'supervisor' && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: '-2px',
                    right: '-2px',
                    fontSize: '12px',
                    background: '#fff',
                    borderRadius: '50%',
                    width: '16px',
                    height: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  👁️
                </div>
              )}
              {submitMode === 'consensus' &&
                p.role === 'editor' &&
                readyStates.get(p.userToken) && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-4px',
                      fontSize: '14px',
                      background: '#10b981',
                      borderRadius: '50%',
                      width: '18px',
                      height: '18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '2px solid #fff',
                    }}
                  >
                    ✓
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
