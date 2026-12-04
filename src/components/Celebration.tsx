import { useEffect, useMemo, type CSSProperties } from 'react';
import { create } from 'zustand';

interface Celebration {
  id: number;
  emoji: string;
  title: string;
  subtitle?: string;
}

const useCelebrationStore = create<{ current: Celebration | null }>(() => ({ current: null }));
let next = 1;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Petite fête visuelle (séance terminée, record, série d'habitudes…). */
export function celebrate(c: Omit<Celebration, 'id'>) {
  clearTimeout(timer);
  useCelebrationStore.setState({ current: { ...c, id: next++ } });
  try {
    navigator.vibrate?.([30, 40, 30]);
  } catch {
    /* non supporté */
  }
  timer = setTimeout(() => useCelebrationStore.setState({ current: null }), 3200);
}

const COLORS = ['var(--ring-1)', 'var(--ring-2)', 'var(--ring-3)', 'var(--ring-4)', 'var(--accent)'];

function Confetti({ seed }: { seed: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => {
        const r = (n: number) => {
          const x = Math.sin(seed * 999 + i * 97.13 + n * 13.7) * 10000;
          return x - Math.floor(x);
        };
        return {
          left: r(1) * 100,
          delay: r(2) * 0.25,
          duration: 1.4 + r(3) * 1.1,
          drift: (r(4) - 0.5) * 160,
          rotate: r(5) * 720 - 360,
          size: 6 + r(6) * 6,
          color: COLORS[i % COLORS.length],
          round: r(7) > 0.6,
        };
      }),
    [seed],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden motion-reduce:hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece absolute top-[-16px]"
          style={
            {
              left: `${p.left}%`,
              width: p.size,
              height: p.round ? p.size : p.size * 0.45,
              background: p.color,
              borderRadius: p.round ? '9999px' : '2px',
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              '--drift': `${p.drift}px`,
              '--rot': `${p.rotate}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function CelebrationHost() {
  const current = useCelebrationStore((s) => s.current);
  useEffect(() => () => clearTimeout(timer), []);
  if (!current) return null;
  return (
    <>
      <Confetti key={current.id} seed={current.id} />
      <div className="pointer-events-none fixed inset-x-0 top-1/3 z-[71] flex justify-center px-6" role="status" aria-live="polite">
        <div className="animate-celebrate flex flex-col items-center gap-1 rounded-3xl border border-line bg-surface/95 px-6 py-5 text-center shadow-card backdrop-blur-md">
          <span className="text-5xl">{current.emoji}</span>
          <p className="text-lg font-bold">{current.title}</p>
          {current.subtitle && <p className="text-sm text-muted">{current.subtitle}</p>}
        </div>
      </div>
    </>
  );
}
