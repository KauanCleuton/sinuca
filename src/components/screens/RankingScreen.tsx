import React from 'react';
import { useGameStore } from '../../store/gameStore';
import { Button } from '../ui/Button';

export const RankingScreen: React.FC = () => {
  const { setScreen, player } = useGameStore();
  const { stats, matchHistory, name } = player;

  const winRate = stats.gamesPlayed > 0
    ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100)
    : 0;

  const modeLabels: Record<string, string> = {
    eight_ball: 'Bola 8', nine_ball: 'Bola 9', practice: 'Treino',
    odd_even: 'Par/Ímpar', bolinha: 'Bolinho', '4x4': '4x4', vs_ai: 'vs IA',
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at 50% 0%, #0d2818 0%, #050a08 60%, #000 100%)',
      padding: 24, fontFamily: 'Inter, sans-serif', color: '#fff',
    }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
          <Button variant="ghost" size="sm" onClick={() => setScreen('home')}>← Voltar</Button>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>🏆 Ranking & Estatísticas</h2>
        </div>

        {/* Player stats card */}
        <div style={{
          background: 'rgba(255,215,0,0.07)', border: '1px solid rgba(255,215,0,0.2)',
          borderRadius: 16, padding: 20, marginBottom: 24,
        }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#FFD700', marginBottom: 16 }}>
            📊 {name} · Estatísticas Globais
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {[
              { label: 'Partidas',     value: stats.gamesPlayed },
              { label: 'Vitórias',     value: stats.gamesWon },
              { label: 'Taxa',         value: `${winRate}%` },
              { label: 'Maior Seq.',   value: stats.highestWinStreak },
              { label: 'Bolas',        value: stats.ballsPocketed },
              { label: 'Faltas',       value: stats.foulsCommitted },
              { label: 'Ganhos',       value: `💰${stats.coinsEarned.toLocaleString()}` },
              { label: 'Perdas',       value: `💰${stats.coinsLost.toLocaleString()}` },
              { label: 'Lucro',        value: `${stats.coinsEarned - stats.coinsLost >= 0 ? '+' : ''}${(stats.coinsEarned - stats.coinsLost).toLocaleString()}` },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 10, padding: '10px 12px' }}>
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</div>
                <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>{value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Match history */}
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'rgba(255,255,255,0.6)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 1 }}>
            Histórico de Partidas
          </div>
          {matchHistory.length === 0 && (
            <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 14, textAlign: 'center', padding: 40 }}>
              Nenhuma partida ainda. Jogue e veja seu histórico aqui!
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {matchHistory.map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  background: m.won ? 'rgba(46,204,113,0.07)' : 'rgba(231,76,60,0.07)',
                  border: `1px solid ${m.won ? 'rgba(46,204,113,0.2)' : 'rgba(231,76,60,0.2)'}`,
                  borderRadius: 10, padding: '10px 14px',
                }}
              >
                <div style={{ fontSize: 20 }}>{m.won ? '🏆' : '😞'}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    {modeLabels[m.mode] ?? m.mode} vs {m.opponent}
                  </div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>
                    {new Date(m.date).toLocaleDateString('pt-BR')} · {m.turns} turnos
                  </div>
                </div>
                <div style={{
                  fontSize: 14, fontWeight: 700,
                  color: m.coinChange >= 0 ? '#2ecc71' : '#e74c3c',
                }}>
                  {m.coinChange >= 0 ? '+' : ''}{m.coinChange.toLocaleString('pt-BR')}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
