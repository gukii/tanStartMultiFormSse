import React, { useState } from 'react';
import { useCollab } from './CollaborativeProvider';

interface CollabSubmitControlProps {
  onSubmit: (data: Record<string, any>) => void | Promise<void>;
}

export function CollabSubmitControl({ onSubmit }: CollabSubmitControlProps) {
  const { submitMode, setReady, readyStates, canSubmit, submitForm, role, userToken } =
    useCollab();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const myReadyState = readyStates.get(userToken) || false;

  const handleSubmit = async () => {
    if (!canSubmit || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const finalData = await submitForm();
      await onSubmit(finalData);
    } catch (error: any) {
      console.error('Submit failed:', error);
      alert(`Failed to submit: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleReady = () => {
    setReady(!myReadyState);
  };

  if (role === 'supervisor') {
    return (
      <div
        style={{
          padding: '10px 15px',
          background: '#f9fafb',
          border: '1px solid #e5e7eb',
          borderRadius: '6px',
          color: '#6b7280',
          fontStyle: 'italic',
          fontSize: '14px',
        }}
      >
        Read-only mode (Supervisor view)
      </div>
    );
  }

  if (submitMode === 'consensus') {
    return (
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          onClick={handleToggleReady}
          style={{
            padding: '10px 20px',
            fontSize: '14px',
            fontWeight: '500',
            borderRadius: '6px',
            border: myReadyState ? '2px solid #10b981' : '2px solid #6b7280',
            background: myReadyState ? '#d1fae5' : '#fff',
            color: myReadyState ? '#065f46' : '#374151',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          type="button"
        >
          {myReadyState ? '✓ Ready' : 'Mark Ready'}
        </button>

        <button
          onClick={handleSubmit}
          disabled={!canSubmit || isSubmitting}
          style={{
            padding: '10px 20px',
            fontSize: '14px',
            fontWeight: '500',
            borderRadius: '6px',
            border: 'none',
            background: canSubmit && !isSubmitting ? '#3b82f6' : '#9ca3af',
            color: '#fff',
            cursor: canSubmit && !isSubmitting ? 'pointer' : 'not-allowed',
            opacity: canSubmit && !isSubmitting ? 1 : 0.6,
            transition: 'all 0.2s',
          }}
          type="button"
        >
          {isSubmitting ? 'Submitting...' : 'Submit Form (All Ready Required)'}
        </button>

        {!canSubmit && !isSubmitting && (
          <span style={{ fontSize: '12px', color: '#ef4444', fontStyle: 'italic' }}>
            Waiting for all participants to be ready
          </span>
        )}
      </div>
    );
  }

  // 'any' mode
  return (
    <button
      onClick={handleSubmit}
      disabled={isSubmitting}
      style={{
        padding: '12px 24px',
        fontSize: '16px',
        fontWeight: '500',
        borderRadius: '6px',
        border: 'none',
        background: isSubmitting ? '#9ca3af' : '#3b82f6',
        color: '#fff',
        cursor: isSubmitting ? 'not-allowed' : 'pointer',
        transition: 'all 0.2s',
      }}
      type="button"
    >
      {isSubmitting ? 'Submitting...' : 'Submit Form'}
    </button>
  );
}
