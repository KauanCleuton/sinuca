import React from 'react';
import { useGameStore } from '../../store/gameStore';
import { Button } from '../ui/Button';
import { ACHIEVEMENT_DEFS } from '../../constants';

export const AchievementsScreen: React.FC = () => {
  const { setScreen, player } = useGameStore();
  const unlocked = new Set(player.achievements);
  const pct = Math.round((unlocked.size / ACHIEVEMENT_DEFS.length) * 100);

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at 50% 0%, #0d2818 0%, #050a08 60%, #000 100%)',
      padding: 24, fontFamily: 'Inter, sans-serif', color: '#fff',
    }}>
      <div style={{ maxWidth: 580, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
          <Button variant="ghost" size="sm" onClick={() => setScreen('home')}>← Voltar</Button>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>🥇 Conquistas</h2>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>
              {unlocked.size} / {ACHIEVEMENT_DEFS.length} desbloqueadas ({pct}%)
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ height: 8, background: 'rgba(255,255,255,0.08)', borderRadius: 4, marginBottom: 24, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${pct}%`, background: 'linear-gradient(90deg, #2ecc71, #f39c12)', borderRadius: 4 }} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {ACHIEVEMENT_DEFS.map((a) => {
            const done = unlocked.has(a.id);
            return (
              <div
                key={a.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 14,
                  background: done ? 'rgba(46,204,113,0.08)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${done ? 'rgba(46,204,113,0.25)' : 'rgba(255,255,255,0.06)'}`,
                  borderRadius: 12, padding: '12px 16px',
                  opacity: done ? 1 : 0.55,
                  transition: 'all 0.3s',
                }}
              >
                <div style={{ fontSize: 28, filter: done ? 'none' : 'grayscale(100%)' }}>{a.icon}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: done ? '#fff' : 'rgba(255,255,255,0.4)' }}>
                    {a.name}
                  </div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 2 }}>
                    {a.description}
                  </div>
                </div>
                <div style={{ fontSize: 18 }}>{done ? '✅' : '🔒'}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
