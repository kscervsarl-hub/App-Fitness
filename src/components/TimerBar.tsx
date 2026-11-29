import { Pause, Play, Timer, X } from 'lucide-react';
import { formatClock } from '../lib/utils';
import { useTimer } from '../store/useTimer';
import { cx, ProgressBar } from './ui';

/** Minuteur de repos flottant, visible depuis tous les onglets. */
export function TimerBar() {
  const { status, label, remainingMs, durationSec, adjust, pause, resume, stop } = useTimer();
  if (status === 'idle') return null;
  const done = status === 'done';
  const remaining = Math.ceil(remainingMs / 1000);
  const progress = durationSec ? 1 - remainingMs / (durationSec * 1000) : 1;

  return (
    <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-3">
      <div
        role="timer"
        aria-live={done ? 'assertive' : 'off'}
        className={cx(
          'animate-pop w-full max-w-lg rounded-2xl border bg-surface/95 p-3 shadow-card backdrop-blur-md',
          done ? 'animate-flash border-accent' : 'border-line',
        )}
      >
        <div className="flex items-center gap-2">
          <div className={cx('hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl min-[400px]:flex', done ? 'bg-accent text-on-accent' : 'bg-blue/15 text-blue-strong')}>
            <Timer size={22} />
          </div>
          <div className="min-w-[5.25rem] flex-1">
            <p className="truncate text-xs font-medium uppercase tracking-wide text-muted">{done ? 'Repos terminé' : label}</p>
            <p className={cx('tabular whitespace-nowrap text-2xl font-bold leading-tight', done && 'text-accent-strong')}>
              {done ? "C'est reparti !" : formatClock(remaining)}
            </p>
          </div>
          {!done && (
            <>
              <button type="button" onClick={() => adjust(-15)} className="tabular h-10 shrink-0 rounded-xl bg-surface-2 px-2 text-sm font-semibold hover:bg-surface-3" aria-label="Retirer 15 secondes">
                −15
              </button>
              <button type="button" onClick={() => adjust(15)} className="tabular h-10 shrink-0 rounded-xl bg-surface-2 px-2 text-sm font-semibold hover:bg-surface-3" aria-label="Ajouter 15 secondes">
                +15
              </button>
              <button
                type="button"
                onClick={status === 'paused' ? resume : pause}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 hover:bg-surface-3"
                aria-label={status === 'paused' ? 'Reprendre' : 'Pause'}
              >
                {status === 'paused' ? <Play size={18} /> : <Pause size={18} />}
              </button>
            </>
          )}
          <button type="button" onClick={stop} className="flex h-10 w-9 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg" aria-label="Arrêter le minuteur">
            <X size={20} />
          </button>
        </div>
        {!done && <ProgressBar value={progress} color="var(--blue)" className="mt-2.5 h-1.5" />}
      </div>
    </div>
  );
}
