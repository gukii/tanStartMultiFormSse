import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

interface InviteQRCodeProps {
  inviteToken: string;
}

export function InviteQRCode({ inviteToken }: InviteQRCodeProps) {
  const [showQR, setShowQR] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const inviteUrl = `${window.location.origin}/collab/join?invite=${inviteToken}`;

  useEffect(() => {
    if (showQR && canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, inviteUrl, {
        width: 250,
        margin: 2,
        color: {
          dark: '#000',
          light: '#fff',
        },
      }).catch((error) => {
        console.error('QR code generation failed:', error);
      });
    }
  }, [showQR, inviteUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
      alert('Failed to copy link to clipboard');
    }
  };

  return (
    <div
      style={{
        background: '#f9fafb',
        padding: '15px',
        borderRadius: '8px',
        border: '1px solid #e5e7eb',
      }}
    >
      <div style={{ marginBottom: '10px' }}>
        <button
          onClick={() => setShowQR(!showQR)}
          style={{
            padding: '8px 16px',
            fontSize: '14px',
            fontWeight: '500',
            borderRadius: '6px',
            border: '1px solid #d1d5db',
            background: '#fff',
            color: '#374151',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          type="button"
        >
          {showQR ? 'Hide QR Code' : 'Show QR Code to Invite'}
        </button>
      </div>

      {showQR && (
        <div style={{ textAlign: 'center' }}>
          <canvas ref={canvasRef} style={{ maxWidth: '100%', height: 'auto' }} />

          <p style={{ fontSize: '12px', color: '#6b7280', margin: '10px 0' }}>
            Scan this QR code to join the collaboration session
          </p>

          <div style={{ marginTop: '10px' }}>
            <button
              onClick={handleCopyLink}
              style={{
                padding: '8px 16px',
                fontSize: '13px',
                fontWeight: '500',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                background: copied ? '#d1fae5' : '#fff',
                color: copied ? '#065f46' : '#374151',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              type="button"
            >
              {copied ? '✓ Copied!' : 'Copy Invite Link'}
            </button>
          </div>

          <p
            style={{
              fontSize: '11px',
              color: '#9ca3af',
              marginTop: '10px',
              wordBreak: 'break-all',
            }}
          >
            {inviteUrl}
          </p>
        </div>
      )}
    </div>
  );
}
