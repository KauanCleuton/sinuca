import React, { useRef, useCallback } from 'react';
import type { SpinState } from '../../types';

interface Props {
  spin: SpinState;
  onChange: (x: number, y: number) => void;
  disabled?: boolean;
}

const SIZE = 70;
const RADIUS = SIZE / 2 - 4;

const SPIN_LABELS: Array<{ angle: number; label: string; color: string }> = [
  { angle: -90,  label: 'F', color: '#00e676' },   // 12h = Follow
  { angle: 90,   label: 'D', color: '#ff5252' },   // 6h = Draw
  { angle: 0,    label: 'R', color: '#40c4ff' },   // 3h = Right
  { angle: 180,  label: 'L', color: '#40c4ff' },   // 9h = Left
];

export const SpinSelector: React.FC<Props> = ({ spin, onChange, disabled }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  const handlePointer = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = SIZE / 2, cy = SIZE / 2;
    const px = e.clientX - rect.left - cx;
    const py = e.clientY - rect.top  - cy;
    const len = Math.hypot(px, py);
    const maxR = RADIUS - 4;
    const clampedLen = Math.min(len, maxR);
    const sx = len > 0 ? (px / len) * (clampedLen / maxR) : 0;
    const sy = len > 0 ? (py / len) * (clampedLen / maxR) : 0;
    // Invert Y because SVG Y goes down but spin convention: up = follow (+y)
    onChange(sx, -sy);
  }, [onChange, disabled]);

  const dotX = SIZE / 2 + spin.x * RADIUS;
  const dotY = SIZE / 2 - spin.y * RADIUS; // invert Y for display

  const spinColor = spin.y > 0.2 ? '#00e676' : spin.y < -0.2 ? '#ff5252' : '#ffffff';

  return (
    <div style={{ textAlign: 'center', userSelect: 'none' }}>
      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)', marginBottom: 4, letterSpacing: 1, textTransform: 'uppercase' }}>
        Efeito
      </div>
      <svg
        ref={svgRef}
        width={SIZE} height={SIZE}
        style={{ cursor: disabled ? 'not-allowed' : 'crosshair', opacity: disabled ? 0.5 : 1 }}
        onPointerDown={handlePointer}
        onPointerMove={(e) => { if (e.buttons === 1) handlePointer(e); }}
      >
        {/* Ball background */}
        <defs>
          <radialGradient id="ballGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#F0F0F0" />
            <stop offset="70%" stopColor="#C0C0C0" />
            <stop offset="100%" stopColor="#888" />
          </radialGradient>
          <clipPath id="ballClip">
            <circle cx={SIZE/2} cy={SIZE/2} r={RADIUS} />
          </clipPath>
        </defs>

        <circle cx={SIZE/2} cy={SIZE/2} r={RADIUS} fill="url(#ballGrad)" />

        {/* Grid lines */}
        <line x1={SIZE/2} y1={SIZE/2 - RADIUS} x2={SIZE/2} y2={SIZE/2 + RADIUS}
          stroke="rgba(0,0,0,0.15)" strokeWidth={1} clipPath="url(#ballClip)" />
        <line x1={SIZE/2 - RADIUS} y1={SIZE/2} x2={SIZE/2 + RADIUS} y2={SIZE/2}
          stroke="rgba(0,0,0,0.15)" strokeWidth={1} clipPath="url(#ballClip)" />
        <circle cx={SIZE/2} cy={SIZE/2} r={RADIUS * 0.5}
          fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth={1} />

        {/* Labels */}
        {SPIN_LABELS.map(({ angle, label, color }) => {
          const rad = (angle - 90) * Math.PI / 180;
          const lx = SIZE/2 + Math.cos(rad) * (RADIUS - 6);
          const ly = SIZE/2 + Math.sin(rad) * (RADIUS - 6);
          return (
            <text key={label} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle"
              fontSize={8} fontWeight="bold" fill={color} style={{ pointerEvents: 'none' }}>
              {label}
            </text>
          );
        })}

        {/* Spin dot */}
        <circle cx={dotX} cy={dotY} r={5}
          fill={spinColor} stroke="#000" strokeWidth={1.5}
          style={{ pointerEvents: 'none' }}
        />
        {/* Crosshair on dot */}
        <line x1={dotX - 4} y1={dotY} x2={dotX + 4} y2={dotY}
          stroke="rgba(0,0,0,0.7)" strokeWidth={0.8} />
        <line x1={dotX} y1={dotY - 4} x2={dotX} y2={dotY + 4}
          stroke="rgba(0,0,0,0.7)" strokeWidth={0.8} />

        {/* Border */}
        <circle cx={SIZE/2} cy={SIZE/2} r={RADIUS}
          fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={1.5} />
      </svg>
      <div style={{ fontSize: 9, color: spinColor, marginTop: 3, fontWeight: 600, letterSpacing: 0.5 }}>
        {spin.label}
      </div>
    </div>
  );
};
