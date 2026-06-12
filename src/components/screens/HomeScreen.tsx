import React from 'react';
import { useGameStore } from '../../store/gameStore';

// ── Ícones SVG profissionais ───────────────────────────────────────────────
const IGIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/>
  </svg>
);

const GHIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
  </svg>
);

// SVGs dos botões do menu
const svgPlay     = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>;
const svgNet      = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3a4.237 4.237 0 0 0-6 0zm-4-4 2 2a7.074 7.074 0 0 1 10 0l2-2C15.14 9.14 8.87 9.14 5 13z"/></svg>;
const svgBot      = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7H4a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2M7.5 13A2.5 2.5 0 0 0 5 15.5 2.5 2.5 0 0 0 7.5 18a2.5 2.5 0 0 0 2.5-2.5A2.5 2.5 0 0 0 7.5 13m9 0a2.5 2.5 0 0 0-2.5 2.5 2.5 2.5 0 0 0 2.5 2.5 2.5 2.5 0 0 0 2.5-2.5A2.5 2.5 0 0 0 16.5 13M7 19l-1.5 3H18.5L17 19H7z"/></svg>;
const svgShop     = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6h-2c0-2.76-2.24-5-5-5S7 3.24 7 6H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-7-3c1.66 0 3 1.34 3 3H9c0-1.66 1.34-3 3-3zm7 17H5V8h14v12z"/></svg>;
const svgTrophy   = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM7 10.82C5.84 10.4 5 9.3 5 8V7h2v3.82zM19 8c0 1.3-.84 2.4-2 2.82V7h2v1z"/></svg>;
const svgMedal    = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>;
const svgGear     = <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>;

// ── Componente MenuBtn ─────────────────────────────────────────────────────
interface MenuBtnProps {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  onClick: () => void;
  color?: 'green' | 'blue' | 'default' | 'ghost';
}
const MenuBtn: React.FC<MenuBtnProps> = ({ icon, label, sub, onClick, color = 'default' }) => {
  const styles: Record<string, React.CSSProperties> = {
    green:   { background: 'linear-gradient(135deg,#2ecc71,#27ae60)', color: '#fff', boxShadow: '0 4px 14px rgba(46,204,113,0.3)' },
    blue:    { background: 'linear-gradient(135deg,#1a6aff,#0044cc)', color: '#fff', boxShadow: '0 4px 14px rgba(26,106,255,0.3)' },
    default: { background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' },
    ghost:   { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.5)' },
  };
  return (
    <button onClick={onClick} style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: 6, padding: '14px 8px', borderRadius: 14, cursor: 'pointer',
      border: 'none', width: '100%', textAlign: 'center', transition: 'opacity 0.15s',
      ...styles[color],
    }}
    onMouseEnter={e => (e.currentTarget.style.opacity = '0.85')}
    onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
    >
      <span style={{ opacity: 0.9 }}>{icon}</span>
      <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>{label}</span>
      {sub && <span style={{ fontSize: 10, opacity: 0.6, lineHeight: 1 }}>{sub}</span>}
    </button>
  );
};

// ── Tela principal ─────────────────────────────────────────────────────────
export const HomeScreen: React.FC = () => {
  const { setScreen, player, setPlayerName, setVsAI } = useGameStore();
  const [editingName, setEditingName] = React.useState(false);
  const [tmpName, setTmpName]         = React.useState(player.name);

  const winRate = player.stats.gamesPlayed > 0
    ? Math.round((player.stats.gamesWon / player.stats.gamesPlayed) * 100) : 0;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at 50% 0%, #0a2015 0%, #050a08 55%, #000 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '28px 20px 0', fontFamily: 'Inter, sans-serif', color: '#fff',
    }}>
      <div style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

        {/* ── Logo ──────────────────────────────────────────────────────── */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img
            src="/logo.png"
            alt="Sinuca Pro"
            style={{
              width: 164, height: 164, borderRadius: 38,
              boxShadow: '0 14px 56px rgba(46,204,113,0.35), 0 4px 18px rgba(0,0,0,0.85)',
              marginBottom: 16, objectFit: 'cover', display: 'block', margin: '0 auto 16px',
            }}
          />
          <h1 style={{
            fontSize: 'clamp(34px, 7vw, 54px)', fontWeight: 900,
            margin: 0, letterSpacing: -1,
            background: 'linear-gradient(135deg, #2ecc71 0%, #27ae60 50%, #f39c12 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>SINUCA PRO</h1>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.28)', letterSpacing: 4, textTransform: 'uppercase', marginTop: 4 }}>
            Bilhar & Sinuca
          </div>
        </div>

        {/* ── Player card ───────────────────────────────────────────────── */}
        <div style={{
          background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)',
          borderRadius: 18, padding: '13px 18px', marginBottom: 24,
          display: 'flex', alignItems: 'center', gap: 13, width: '100%', boxSizing: 'border-box',
        }}>
          <div style={{
            width: 42, height: 42, borderRadius: '50%', flexShrink: 0,
            background: 'linear-gradient(135deg, #2ecc71, #27ae60)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, fontWeight: 800,
          }}>
            {player.name.charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            {editingName ? (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input
                  autoFocus value={tmpName}
                  onChange={e => setTmpName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { setPlayerName(tmpName); setEditingName(false); } }}
                  style={{
                    flex: 1, background: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    borderRadius: 6, padding: '4px 8px', color: '#fff', fontSize: 14, outline: 'none',
                  }}
                />
                <button onClick={() => { setPlayerName(tmpName); setEditingName(false); }}
                  style={{ background: '#2ecc71', border: 'none', borderRadius: 6, padding: '4px 10px', color: '#fff', cursor: 'pointer', fontSize: 13 }}>
                  ✓
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
                onClick={() => { setTmpName(player.name); setEditingName(true); }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{player.name}</span>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="rgba(255,255,255,0.35)">
                  <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>
                </svg>
              </div>
            )}
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginTop: 2 }}>
              {player.stats.gamesPlayed} partidas · {winRate}% vitórias
            </div>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#FFD700' }}>
              {player.coins.toLocaleString('pt-BR')}
            </div>
            <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', letterSpacing: 1 }}>MOEDAS</div>
          </div>
        </div>

        {/* ── Botões principais (destaque) ──────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, width: '100%', marginBottom: 10 }}>
          <MenuBtn icon={svgPlay}  label="Jogar Local"    sub="2 jogadores"  color="green"
            onClick={() => { setVsAI(false); setScreen('mode_select'); }} />
          <MenuBtn icon={svgNet}   label="Multiplayer"    sub="Online P2P"   color="blue"
            onClick={() => setScreen('multiplayer')} />
        </div>

        {/* ── Grid 2×3 de botões secundários ───────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 9, width: '100%', marginBottom: 10 }}>
          <MenuBtn icon={svgBot}    label="vs Robô"   color="default"
            onClick={() => { setVsAI(true); setScreen('mode_select'); }} />
          <MenuBtn icon={svgShop}   label="Loja"      color="default"
            onClick={() => setScreen('shop')} />
          <MenuBtn icon={svgTrophy} label="Ranking"   color="default"
            onClick={() => setScreen('ranking')} />
          <MenuBtn icon={svgMedal}  label="Conquistas" color="default"
            onClick={() => setScreen('achievements')} />
          <div style={{ gridColumn: 'span 2' }}>
            <MenuBtn icon={svgGear}  label="Configurações" color="ghost"
              onClick={() => setScreen('settings')} />
          </div>
        </div>

        {/* ── Stats strip ───────────────────────────────────────────────── */}
        <div style={{
          marginTop: 14, marginBottom: 20,
          display: 'flex', gap: 16, fontSize: 12,
          color: 'rgba(255,255,255,0.28)', justifyContent: 'center',
        }}>
          <span>{player.stats.gamesWon} vitórias</span>
          <span>·</span>
          <span>Sequência: {player.stats.currentWinStreak}</span>
          <span>·</span>
          <span>{player.achievements.length} conquistas</span>
        </div>
      </div>

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <footer style={{
        width: '100%', marginTop: 'auto',
        background: 'rgba(0,0,0,0.55)',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: '18px 24px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
      }}>
        {/* Sobre o jogo */}
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
          {[
            ['6 modos de jogo', 'rgba(46,204,113,0.7)'],
            ['Física realista', 'rgba(241,196,15,0.7)'],
            ['Multiplayer P2P', 'rgba(26,106,255,0.7)'],
            ['IA com 4 níveis', 'rgba(155,89,182,0.7)'],
          ].map(([label, color]) => (
            <span key={label} style={{
              fontSize: 11, color: 'rgba(255,255,255,0.45)',
              display: 'flex', alignItems: 'center', gap: 5,
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: color, display: 'inline-block' }} />
              {label}
            </span>
          ))}
        </div>

        {/* Divisor */}
        <div style={{ width: '100%', maxWidth: 320, height: 1, background: 'rgba(255,255,255,0.06)' }} />

        {/* Créditos desenvolvedor */}
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.2)', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8 }}>
            Desenvolvido por
          </div>
          <div style={{ display: 'flex', gap: 20, justifyContent: 'center', flexWrap: 'wrap' }}>
            <a href="https://instagram.com/kauan.cleuton" target="_blank" rel="noopener noreferrer"
              style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'rgba(255,255,255,0.5)', textDecoration: 'none', fontSize: 13 }}
              onMouseEnter={e => (e.currentTarget.style.color = '#E1306C')}
              onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.5)')}>
              <IGIcon /> kauan.cleuton
            </a>
            <a href="https://github.com/KauanCleuton" target="_blank" rel="noopener noreferrer"
              style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'rgba(255,255,255,0.5)', textDecoration: 'none', fontSize: 13 }}
              onMouseEnter={e => (e.currentTarget.style.color = '#fff')}
              onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.5)')}>
              <GHIcon /> KauanCleuton
            </a>
          </div>
        </div>

        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.12)', textAlign: 'center' }}>
          Sinuca Pro v1.0 · Apenas moeda virtual · Sem dinheiro real
        </div>
      </footer>
    </div>
  );
};
