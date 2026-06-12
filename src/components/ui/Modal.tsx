import React from 'react';

interface Props {
  open: boolean;
  onClose?: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidth?: number;
}

export const Modal: React.FC<Props> = ({ open, onClose, title, children, maxWidth = 420 }) => {
  if (!open) return null;
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.75)',
        backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
      }}
      onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
    >
      <div style={{
        background: 'linear-gradient(135deg, #0d1117, #0a0f14)',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: 16,
        padding: 28,
        width: '100%',
        maxWidth,
        boxShadow: '0 24px 80px rgba(0,0,0,0.8)',
        animation: 'fadeIn 0.2s ease',
      }}>
        {title && (
          <div style={{
            fontSize: 20, fontWeight: 700, color: '#fff',
            marginBottom: 20, borderBottom: '1px solid rgba(255,255,255,0.08)',
            paddingBottom: 14,
          }}>
            {title}
          </div>
        )}
        {children}
      </div>
    </div>
  );
};
