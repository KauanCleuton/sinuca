import React from 'react';
import { useGameStore } from '../../store/gameStore';
import { Button } from '../ui/Button';
import { setSoundEnabled, setSoundVolume } from '../../utils/sounds';
import {
  getControlSettings, saveControlSettings,
  type AimMode, type PowerMode,
} from '../../utils/controlSettings';

export const SettingsScreen: React.FC = () => {
  const { setScreen, soundEnabled, soundVolume, setSoundEnabled: setEnabled, setSoundVolume: setVolume, player, setPlayerName } = useGameStore();
  const [name, setName] = React.useState(player.name);
  const [ctrl, setCtrl] = React.useState(getControlSettings);

  const updateCtrl = (patch: Partial<typeof ctrl>) => {
    const next = { ...ctrl, ...patch };
    setCtrl(next);
    saveControlSettings(next);
  };

  const handleSoundToggle = () => {
    const next = !soundEnabled;
    setEnabled(next);
    setSoundEnabled(next);
  };

  const handleVolume = (v: number) => {
    setVolume(v);
    setSoundVolume(v);
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at 50% 0%, #0d2818 0%, #050a08 60%, #000 100%)',
      padding: 24, fontFamily: 'Inter, sans-serif', color: '#fff',
    }}>
      <div style={{ maxWidth: 480, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
          <Button variant="ghost" size="sm" onClick={() => setScreen('home')}>← Voltar</Button>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>⚙️ Configurações</h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Name */}
          <Section title="Perfil">
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                style={{
                  flex: 1, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: 10, padding: '10px 14px', color: '#fff', fontSize: 14, outline: 'none',
                }}
              />
              <Button variant="primary" size="sm" onClick={() => setPlayerName(name)}>Salvar</Button>
            </div>
          </Section>

          {/* Audio */}
          <Section title="Áudio">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontSize: 14 }}>Sons do Jogo</span>
              <Toggle on={soundEnabled} onClick={handleSoundToggle} />
            </div>
            {soundEnabled && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', width: 60 }}>Volume</span>
                <input
                  type="range" min={0} max={1} step={0.05} value={soundVolume}
                  onChange={(e) => handleVolume(parseFloat(e.target.value))}
                  style={{ flex: 1, accentColor: '#2ecc71' }}
                />
                <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', width: 35 }}>
                  {Math.round(soundVolume * 100)}%
                </span>
              </div>
            )}
          </Section>

          {/* Control settings */}
          <Section title="Controles (Mobile)">
            <OptionGroup
              label="Modo de Mira"
              options={[
                { value: 'drag',        label: 'Arrastar', desc: 'Move o dedo para mirar em qualquer direção' },
                { value: 'rotational',  label: 'Rotacional', desc: 'Arrasto horizontal gira a mira ao redor da branca' },
                { value: 'assisted',    label: 'Assistida', desc: 'Linha de mira ampliada com mais auxílio visual' },
              ] as {value: AimMode; label: string; desc: string}[]}
              selected={ctrl.aimMode}
              onChange={(v) => updateCtrl({ aimMode: v as AimMode })}
            />

            <div style={{ marginTop: 14 }}>
              <OptionGroup
                label="Modo de Força"
                options={[
                  { value: 'bar',   label: 'Barra', desc: 'Arraste o dedo para baixo para carregar força' },
                  { value: 'pull',  label: 'Puxar', desc: 'Distância do toque inicial define a força' },
                  { value: 'hold',  label: 'Segurar', desc: 'Mantenha o dedo pressionado — força acumula automaticamente' },
                ] as {value: PowerMode; label: string; desc: string}[]}
                selected={ctrl.powerMode}
                onChange={(v) => updateCtrl({ powerMode: v as PowerMode })}
              />
            </div>

            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 6 }}>
                Sensibilidade de Mira
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', width: 28 }}>Lenta</span>
                <input
                  type="range" min={0.5} max={2.0} step={0.1} value={ctrl.sensitivity}
                  onChange={(e) => updateCtrl({ sensitivity: parseFloat(e.target.value) })}
                  style={{ flex: 1, accentColor: '#2ecc71' }}
                />
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', width: 36 }}>Rápida</span>
              </div>
            </div>

            <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 13 }}>Assistência de Mira</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>Exibe linha de direção da bola alvo</div>
              </div>
              <Toggle on={ctrl.aimAssist} onClick={() => updateCtrl({ aimAssist: !ctrl.aimAssist })} />
            </div>
          </Section>

          {/* Controls help */}
          <Section title="Controles (PC)">
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 1.8 }}>
              <div>🖱 <strong>Mover mouse</strong> — ajusta a mira</div>
              <div>🖱 <strong>Botão esquerdo (segurar)</strong> — carrega força</div>
              <div>🖱 <strong>Soltar botão</strong> — executa tacada</div>
              <div>🔵 <strong>Seletor de spin</strong> — clique no círculo do HUD</div>
            </div>
          </Section>

          {/* About */}
          <Section title="Sobre">
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6 }}>
              <div>Sinuca Pro v1.0.0</div>
              <div>Física avançada com spin realista (Draw, Follow, English)</div>
              <div>8-ball, 9-ball, Treino e mais modos</div>
              <div style={{ marginTop: 8, color: 'rgba(255,255,255,0.25)', fontSize: 11 }}>
                ⚠️ Sistema de moeda virtual apenas — sem dinheiro real
              </div>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div style={{
    background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 14, padding: '16px 18px',
  }}>
    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
      {title}
    </div>
    {children}
  </div>
);

const OptionGroup: React.FC<{
  label: string;
  options: { value: string; label: string; desc: string }[];
  selected: string;
  onChange: (v: string) => void;
}> = ({ label, options, selected, onChange }) => (
  <div>
    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 8 }}>{label}</div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {options.map(opt => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            background: selected === opt.value ? 'rgba(46,204,113,0.12)' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${selected === opt.value ? 'rgba(46,204,113,0.5)' : 'rgba(255,255,255,0.1)'}`,
            borderRadius: 10, padding: '8px 12px', cursor: 'pointer', textAlign: 'left', width: '100%',
          }}
        >
          <div style={{
            width: 16, height: 16, borderRadius: '50%',
            border: `2px solid ${selected === opt.value ? '#2ecc71' : 'rgba(255,255,255,0.3)'}`,
            background: selected === opt.value ? '#2ecc71' : 'transparent',
            flexShrink: 0,
          }} />
          <div>
            <div style={{ fontSize: 13, color: '#fff', fontWeight: selected === opt.value ? 600 : 400 }}>{opt.label}</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>{opt.desc}</div>
          </div>
        </button>
      ))}
    </div>
  </div>
);

const Toggle: React.FC<{ on: boolean; onClick: () => void }> = ({ on, onClick }) => (
  <button
    onClick={onClick}
    style={{
      width: 44, height: 24, borderRadius: 12,
      background: on ? '#2ecc71' : 'rgba(255,255,255,0.15)',
      border: 'none', cursor: 'pointer', position: 'relative',
      transition: 'background 0.2s',
    }}
  >
    <div style={{
      position: 'absolute', top: 3, left: on ? 23 : 3, width: 18, height: 18,
      borderRadius: '50%', background: '#fff',
      transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
    }} />
  </button>
);
