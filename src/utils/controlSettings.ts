export type AimMode   = 'rotational' | 'drag' | 'assisted';
export type PowerMode = 'bar' | 'pull' | 'hold';

export interface ControlSettings {
  aimMode:     AimMode;
  powerMode:   PowerMode;
  sensitivity: number;   // 0.5–2.0, default 1.0
  aimAssist:   boolean;
}

const DEFAULTS: ControlSettings = {
  aimMode:     'drag',
  powerMode:   'bar',
  sensitivity: 1.0,
  aimAssist:   true,
};

const KEY = 'sinuca_controls_v2';

export function getControlSettings(): ControlSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULTS };
}

export function saveControlSettings(s: ControlSettings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
