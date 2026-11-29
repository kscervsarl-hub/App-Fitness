import { create } from 'zustand';
import { useAppStore } from './useAppStore';

/**
 * Minuteur de repos global : il reste actif quand on change d'onglet.
 * Il s'appuie sur une heure de fin absolue, ce qui le rend fiable même si
 * le navigateur ralentit les intervalles en arrière-plan.
 */
interface TimerState {
  status: 'idle' | 'running' | 'paused' | 'done';
  label: string;
  durationSec: number;
  endAt: number | null;
  remainingMs: number;
  start(durationSec: number, label?: string): void;
  adjust(deltaSec: number): void;
  pause(): void;
  resume(): void;
  stop(): void;
  tick(): void;
}

let audioCtx: AudioContext | null = null;

/** À appeler lors d'un geste utilisateur : iOS/Safari n'autorisent le son qu'après une interaction. */
export function unlockAudio() {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx ??= new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
  } catch {
    /* audio indisponible */
  }
}

export function playAlarm() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + 0.02;
  [0, 0.28, 0.56].forEach((offset, i) => {
    const osc = audioCtx!.createOscillator();
    const gain = audioCtx!.createGain();
    osc.type = 'sine';
    osc.frequency.value = i === 2 ? 1175 : 880;
    gain.gain.setValueAtTime(0.0001, t0 + offset);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.22);
    osc.connect(gain).connect(audioCtx!.destination);
    osc.start(t0 + offset);
    osc.stop(t0 + offset + 0.25);
  });
}

function notifyEnd() {
  const { timerSound, timerVibrate } = useAppStore.getState().settings;
  if (timerSound) playAlarm();
  if (timerVibrate && 'vibrate' in navigator) {
    try {
      navigator.vibrate([200, 100, 200, 100, 300]);
    } catch {
      /* non supporté */
    }
  }
}

let doneTimeout: ReturnType<typeof setTimeout> | undefined;

export const useTimer = create<TimerState>((set, get) => ({
  status: 'idle',
  label: '',
  durationSec: 0,
  endAt: null,
  remainingMs: 0,

  start: (durationSec, label = 'Repos') => {
    unlockAudio();
    clearTimeout(doneTimeout);
    const ms = durationSec * 1000;
    set({ status: 'running', label, durationSec, endAt: Date.now() + ms, remainingMs: ms });
  },

  adjust: (deltaSec) => {
    const s = get();
    if (s.status === 'running' && s.endAt) {
      const endAt = Math.max(Date.now() + 1000, s.endAt + deltaSec * 1000);
      set({ endAt, remainingMs: endAt - Date.now(), durationSec: Math.max(1, s.durationSec + deltaSec) });
    } else if (s.status === 'paused') {
      const remainingMs = Math.max(1000, s.remainingMs + deltaSec * 1000);
      set({ remainingMs, durationSec: Math.max(1, s.durationSec + deltaSec) });
    }
  },

  pause: () => {
    const s = get();
    if (s.status !== 'running' || !s.endAt) return;
    set({ status: 'paused', remainingMs: Math.max(0, s.endAt - Date.now()), endAt: null });
  },

  resume: () => {
    const s = get();
    if (s.status !== 'paused') return;
    unlockAudio();
    set({ status: 'running', endAt: Date.now() + s.remainingMs });
  },

  stop: () => {
    clearTimeout(doneTimeout);
    set({ status: 'idle', endAt: null, remainingMs: 0 });
  },

  tick: () => {
    const s = get();
    if (s.status !== 'running' || !s.endAt) return;
    const remainingMs = s.endAt - Date.now();
    if (remainingMs <= 0) {
      set({ status: 'done', remainingMs: 0, endAt: null });
      notifyEnd();
      doneTimeout = setTimeout(() => {
        if (get().status === 'done') set({ status: 'idle' });
      }, 8000);
    } else {
      set({ remainingMs });
    }
  },
}));

// Un seul intervalle pour toute l'application.
if (typeof window !== 'undefined') {
  setInterval(() => useTimer.getState().tick(), 250);
  document.addEventListener('visibilitychange', () => useTimer.getState().tick());
}
