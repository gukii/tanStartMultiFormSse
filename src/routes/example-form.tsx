import { createFileRoute } from '@tanstack/react-router';
import { useState, useEffect } from 'react';
import { CollaborativeProvider } from '../components/CollaborativeProvider';
import { CollabInput } from '../components/CollabInput';
import { ParticipantsHeader } from '../components/ParticipantsHeader';
import { CollabSubmitControl } from '../components/CollabSubmitControl';
import { CollabToggle } from '../components/CollabToggle';
import { InviteQRCode } from '../components/InviteQRCode';

export const Route = createFileRoute('/example-form')({
  component: ExampleFormPage,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      collab: (search.collab as string) || null,
    };
  },
});

function ExampleFormPage() {
  const { collab: sessionId } = Route.useSearch();
  const [userToken, setUserToken] = useState<string | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  // Load tokens from sessionStorage after component mounts (client-side only)
  useEffect(() => {
    // Mark as mounted to allow conditional rendering
    setMounted(true);

    if (sessionId) {
      const token = sessionStorage.getItem(`collab-token-${sessionId}`);
      const invite = sessionStorage.getItem(`collab-invite-${sessionId}`);
      setUserToken(token);
      setInviteToken(invite);
    }
  }, [sessionId]);

  // During SSR and initial hydration, always render non-collaborative version
  // even if there's a sessionId in the URL
  const shouldShowCollaborative = mounted && sessionId && userToken;

  const handleSubmit = async (finalData: Record<string, any>) => {
    console.log('[Example Form] Submitted data:', finalData);
    alert(`Form submitted!\n\nData: ${JSON.stringify(finalData, null, 2)}`);
  };

  // Not in collab mode - show normal form with option to start collaboration
  if (!shouldShowCollaborative) {
    return (
      <div style={{ maxWidth: '600px', margin: '40px auto', padding: '0 20px' }}>
        <h1 style={{ fontSize: '28px', marginBottom: '10px' }}>Example Form</h1>
        <p style={{ color: '#6b7280', marginBottom: '20px' }}>
          Fill out this form individually or start a collaborative session.
        </p>

        <CollabToggle submitMode="any" />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const formData = new FormData(e.currentTarget);
            const data = Object.fromEntries(formData.entries());
            handleSubmit(data);
          }}
          style={{ background: '#fff', padding: '30px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}
        >
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px' }}>Name</label>
            <input
              name="name"
              type="text"
              placeholder="Enter your name"
              style={{ width: '100%', padding: '10px', fontSize: '14px', border: '1px solid #ccc', borderRadius: '4px' }}
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px' }}>Email</label>
            <input
              name="email"
              type="email"
              placeholder="your@email.com"
              style={{ width: '100%', padding: '10px', fontSize: '14px', border: '1px solid #ccc', borderRadius: '4px' }}
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px' }}>Category</label>
            <select
              name="category"
              style={{ width: '100%', padding: '10px', fontSize: '14px', border: '1px solid #ccc', borderRadius: '4px' }}
            >
              <option value="">Select a category</option>
              <option value="personal">Personal</option>
              <option value="business">Business</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px' }}>Comments</label>
            <textarea
              name="comments"
              placeholder="Enter your comments"
              rows={4}
              style={{ width: '100%', padding: '10px', fontSize: '14px', border: '1px solid #ccc', borderRadius: '4px' }}
            />
          </div>

          <button
            type="submit"
            style={{
              padding: '12px 24px',
              fontSize: '16px',
              fontWeight: '500',
              borderRadius: '6px',
              border: 'none',
              background: '#3b82f6',
              color: '#fff',
              cursor: 'pointer',
            }}
          >
            Submit Form
          </button>
        </form>
      </div>
    );
  }

  // Collaborative mode
  return (
    <CollaborativeProvider sessionId={sessionId} userToken={userToken}>
      <div style={{ maxWidth: '600px', margin: '40px auto', padding: '0 20px' }}>
        <h1 style={{ fontSize: '28px', marginBottom: '20px' }}>Example Form (Collaborative)</h1>

        <ParticipantsHeader />

        {inviteToken && <InviteQRCode inviteToken={inviteToken} />}

        <form
          onSubmit={(e) => e.preventDefault()}
          style={{
            background: '#fff',
            padding: '30px',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            marginTop: '20px',
          }}
        >
          <CollabInput name="name" label="Name">
            <input type="text" placeholder="Enter your name" />
          </CollabInput>

          <CollabInput name="email" label="Email">
            <input type="email" placeholder="your@email.com" />
          </CollabInput>

          <CollabInput name="category" label="Category">
            <select>
              <option value="">Select a category</option>
              <option value="personal">Personal</option>
              <option value="business">Business</option>
              <option value="other">Other</option>
            </select>
          </CollabInput>

          <CollabInput name="comments" label="Comments">
            <textarea placeholder="Enter your comments" rows={4} />
          </CollabInput>

          <div style={{ marginTop: '30px' }}>
            <CollabSubmitControl onSubmit={handleSubmit} />
          </div>
        </form>
      </div>
    </CollaborativeProvider>
  );
}
