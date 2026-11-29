import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useToast } from '../store/useToast';
import { cx } from './ui';

export function Toasts() {
  const { items, dismiss } = useToast();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]" aria-live="polite">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => dismiss(t.id)}
          className={cx(
            'animate-pop pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border px-4 py-3 text-left text-sm shadow-card backdrop-blur-md',
            t.kind === 'success' && 'border-accent/40 bg-surface/95',
            t.kind === 'error' && 'border-danger/50 bg-surface/95',
            t.kind === 'info' && 'border-blue/40 bg-surface/95',
          )}
        >
          {t.kind === 'success' && <CheckCircle2 size={20} className="shrink-0 text-accent" />}
          {t.kind === 'error' && <XCircle size={20} className="shrink-0 text-danger" />}
          {t.kind === 'info' && <Info size={20} className="shrink-0 text-blue" />}
          <span className="leading-snug">{t.message}</span>
        </button>
      ))}
    </div>
  );
}
