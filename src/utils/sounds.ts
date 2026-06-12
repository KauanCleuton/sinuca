import type { SoundType } from '../types';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let enabled = true;
let volume = 0.7;

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = volume;
    masterGain.connect(audioCtx.destination);
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  attack = 0.01,
  release = 0.1,
  gainValue = 0.3,
): void {
  if (!enabled) return;
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(masterGain!);
    osc.type = type;
    osc.frequency.value = frequency;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(gainValue, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration + release);
    osc.start(now);
    osc.stop(now + duration + release);
  } catch {}
}

function playNoise(duration: number, gainValue = 0.15): void {
  if (!enabled) return;
  try {
    const ctx = getCtx();
    const bufLen = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 0.5;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain!);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.start(now);
    source.stop(now + duration + 0.05);
  } catch {}
}

export function playSound(type: SoundType): void {
  switch (type) {
    case 'cue_hit':
      playNoise(0.08, 0.25);
      playTone(300, 0.05, 'triangle', 0.001, 0.05, 0.2);
      break;
    case 'ball_hit':
      playNoise(0.06, 0.3);
      playTone(500, 0.04, 'triangle', 0.001, 0.04, 0.25);
      break;
    case 'ball_pocketed':
      playTone(220, 0.15, 'sine', 0.01, 0.2, 0.35);
      playTone(180, 0.2, 'sine', 0.02, 0.25, 0.2);
      break;
    case 'wall_hit':
      playNoise(0.04, 0.15);
      playTone(400, 0.03, 'square', 0.001, 0.03, 0.12);
      break;
    case 'game_win':
      const melody = [523, 659, 784, 1047];
      melody.forEach((f, i) => {
        setTimeout(() => playTone(f, 0.2, 'sine', 0.02, 0.15, 0.4), i * 150);
      });
      break;
    case 'game_lose':
      const sad = [392, 349, 330, 294];
      sad.forEach((f, i) => {
        setTimeout(() => playTone(f, 0.25, 'sine', 0.02, 0.2, 0.3), i * 200);
      });
      break;
    case 'foul':
      playTone(180, 0.3, 'sawtooth', 0.01, 0.25, 0.25);
      break;
  }
}

export function setSoundEnabled(val: boolean): void { enabled = val; }
export function setSoundVolume(val: number): void {
  volume = val;
  if (masterGain) masterGain.gain.value = val;
}
export function isSoundEnabled(): boolean { return enabled; }
export function getSoundVolume(): number { return volume; }
