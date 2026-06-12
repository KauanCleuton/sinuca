import React from 'react';

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  children: React.ReactNode;
}

const variants: Record<string, React.CSSProperties> = {
  primary: {
    background: 'linear-gradient(135deg, #1d8a38, #0f5c24)',
    color: '#fff',
    border: '1px solid #2ecc71',
    boxShadow: '0 2px 12px rgba(46,204,113,0.3)',
  },
  secondary: {
    background: 'rgba(255,255,255,0.08)',
    color: '#fff',
    border: '1px solid rgba(255,255,255,0.15)',
  },
  danger: {
    background: 'linear-gradient(135deg, #c0392b, #922b21)',
    color: '#fff',
    border: '1px solid #e74c3c',
  },
  ghost: {
    background: 'transparent',
    color: 'rgba(255,255,255,0.7)',
    border: '1px solid rgba(255,255,255,0.12)',
  },
  gold: {
    background: 'linear-gradient(135deg, #d4a017, #8b6914)',
    color: '#fff',
    border: '1px solid #FFD700',
    boxShadow: '0 2px 12px rgba(255,215,0,0.3)',
  },
};

const sizes: Record<string, React.CSSProperties> = {
  sm: { padding: '6px 14px', fontSize: 12 },
  md: { padding: '10px 22px', fontSize: 14 },
  lg: { padding: '14px 32px', fontSize: 16 },
};

export const Button: React.FC<Props> = ({
  variant = 'primary', size = 'md', fullWidth, children, style, disabled, ...rest
}) => {
  return (
    <button
      disabled={disabled}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderRadius: 10,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: 'all 0.2s',
        letterSpacing: 0.3,
        whiteSpace: 'nowrap',
        width: fullWidth ? '100%' : undefined,
        ...variants[variant],
        ...sizes[size],
        ...style,
      }}
      onMouseEnter={(e) => {
        if (!disabled) (e.currentTarget as HTMLButtonElement).style.filter = 'brightness(1.15)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.filter = '';
      }}
      {...rest}
    >
      {children}
    </button>
  );
};
