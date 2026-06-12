import React from 'react';
import { useGameStore } from '../../store/gameStore';
import { Button } from '../ui/Button';
import type { GameMode, Difficulty } from '../../types';

const MODES: Array<{ id: GameMode; name: string; desc: string; icon: string }> = [
  { id: 'eight_ball',  name: 'Bola 8',         icon: '8️⃣', desc: 'Regras oficiais. Sólidas ou listradas. O clássico!' },
  { id: 'nine_ball',   name: 'Bola 9',         icon: '9️⃣', desc: 'Sequência obrigatória. Primeiro a encaçapar a 9 vence.' },
  { id: 'bolinho' as const,     name: 'Bolinho',         icon: '🎯', desc: 'Modo recreativo popular dos bares.' },
  { id: '4x4',         name: '4x4 Bola',       icon: '4️⃣', desc: 'Modo inspirado nas mesas de bar.' },
  { id: 'odd_even',    name: 'Par ou Ímpar',   icon: '🎲', desc: 'Escolha par/ímpar para determinar seu grupo.' },
  { id: 'practice',   name: 'Treino',          icon: '🎓', desc: 'Mesa livre. Pratique efeitos e tacadas sem pressão.' },
];

const AI_DIFFICULTIES: Array<{ id: Difficulty; name: string; desc: string; color: string }> = [
  { id: 'easy',         name: 'Fácil',        desc: 'Erra bastante, para iniciantes',         color: '#2ecc71' },
  { id: 'medium',       name: 'Médio',        desc: 'Jogo equilibrado e divertido',            color: '#f39c12' },
  { id: 'hard',         name: 'Difícil',      desc: 'Usa efeitos e joga estrategicamente',     color: '#e74c3c' },
  { id: 'professional', name: 'Profissional', desc: 'Quase perfeito. Boa sorte!',              color: '#9b59b6' },
];

export const ModeSelectScreen: React.FC = () => {
  const {
    setScreen, selectedMode, setSelectedMode, betAmount, setBetAmount,
    difficulty, setDifficulty, vsAI, setVsAI, opponent, setOpponent,
    player,
  } = useGameStore();

  const [step, setStep] = React.useState<'mode' | 'bet' | 'settings'>('mode');

  const handleSelectMode = (id: GameMode) => {
    setSelectedMode(id);
    setStep('bet');
  };

  const handleStartGame = () => {
    setScreen('game');
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at 50% 0%, #0d2818 0%, #050a08 60%, #000 100%)',
      padding: 24,
      fontFamily: 'Inter, sans-serif',
      color: '#fff',
    }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
          <Button variant="ghost" size="sm" onClick={() => { if (step === 'mode') { setVsAI(false); setScreen('home'); } else setStep('mode'); }}>
            ← Voltar
          </Button>
          <div>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
              {step === 'mode' ? (vsAI ? '🤖 Contra Robô' : '🎱 Modos de Jogo') : step === 'bet' ? '💰 Aposta' : '⚙️ Configurações'}
            </h2>
          </div>
        </div>

        {/* Step: mode selection */}
        {step === 'mode' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => handleSelectMode(m.id)}
                style={{
                  background: selectedMode === m.id ? 'rgba(46,204,113,0.15)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${selectedMode === m.id ? '#2ecc71' : 'rgba(255,255,255,0.1)'}`,
                  borderRadius: 14,
                  padding: '16px 14px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  color: '#fff',
                  transition: 'all 0.2s',
                }}
              >
                <div style={{ fontSize: 28, marginBottom: 6 }}>{m.icon}</div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{m.name}</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', marginTop: 4, lineHeight: 1.4 }}>{m.desc}</div>
              </button>
            ))}
          </div>
        )}

        {/* Step: bet + settings */}
        {step === 'bet' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Difficulty (only vs AI) */}
            {vsAI && (
              <div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Dificuldade da IA
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {AI_DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setDifficulty(d.id)}
                      style={{
                        background: difficulty === d.id ? `${d.color}22` : 'rgba(255,255,255,0.04)',
                        border: `1px solid ${difficulty === d.id ? d.color : 'rgba(255,255,255,0.1)'}`,
                        borderRadius: 10,
                        padding: '10px 12px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        color: '#fff',
                        transition: 'all 0.2s',
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 700, color: d.color }}>{d.name}</div>
                      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>{d.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Opponent name (vs human) */}
            {!vsAI && (
              <div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Nome do Adversário
                </div>
                <input
                  value={opponent}
                  onChange={(e) => setOpponent(e.target.value)}
                  placeholder="Jogador 2"
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: 10, padding: '10px 14px', color: '#fff', fontSize: 14, outline: 'none',
                  }}
                />
              </div>
            )}

            {/* Bet amount */}
            {selectedMode !== 'practice' && (
              <div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
                  Aposta (moedas virtuais) · Saldo: {player.coins.toLocaleString('pt-BR')}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6, marginBottom: 10 }}>
                  {[50, 100, 500, 1000, 5000].map((v) => (
                    <button
                      key={v}
                      onClick={() => setBetAmount(v)}
                      disabled={player.coins < v}
                      style={{
                        background: betAmount === v ? 'rgba(255,215,0,0.2)' : 'rgba(255,255,255,0.05)',
                        border: `1px solid ${betAmount === v ? '#FFD700' : 'rgba(255,255,255,0.1)'}`,
                        borderRadius: 8, padding: '8px 4px', cursor: player.coins >= v ? 'pointer' : 'not-allowed',
                        color: player.coins >= v ? '#fff' : 'rgba(255,255,255,0.3)',
                        fontSize: 12, fontWeight: 600, opacity: player.coins < v ? 0.5 : 1,
                      }}
                    >
                      {v.toLocaleString()}
                    </button>
                  ))}
                </div>
                <div style={{
                  background: 'rgba(255,215,0,0.08)', border: '1px solid rgba(255,215,0,0.2)',
                  borderRadius: 10, padding: '10px 14px', fontSize: 13, color: '#FFD700',
                }}>
                  💰 Aposta: <strong>{betAmount.toLocaleString('pt-BR')}</strong> moedas &nbsp;·&nbsp;
                  Ganho potencial: <strong>+{betAmount.toLocaleString('pt-BR')}</strong>
                </div>
              </div>
            )}

            <Button variant="gold" size="lg" fullWidth onClick={handleStartGame}>
              🎱 Iniciar Partida
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
