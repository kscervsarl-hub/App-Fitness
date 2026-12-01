import { AlertTriangle, CheckCircle2, ChevronDown, Lightbulb, Loader2, Sparkles, Trash2, TrendingUp, Wand2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { confirm } from '../../components/Confirm';
import { Button, Card, cx } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { AIError, callClaude, formatUsd, parseReview, REVIEW_PROMPT } from '../../lib/ai';
import { buildWeeklyData } from '../../lib/review';
import type { AIReview } from '../../lib/types';
import { formatDayMonth, uid } from '../../lib/utils';
import { useAI } from '../../store/useAI';
import { useAppStore } from '../../store/useAppStore';
import { useUI } from '../../store/useUI';
import { AIGenerator } from '../ai/AIGenerator';

/** Bilan des 7 derniers jours par l'IA, conservé dans l'historique. */
export function WeeklyReview() {
  const today = useToday();
  const apiKey = useAI((s) => s.apiKey);
  const model = useAI((s) => s.model);
  const profile = useAI((s) => s.profile);
  const recordUsage = useAI((s) => s.recordUsage);
  const reviews = useAppStore((s) => s.logs.reviews);
  const addReview = useAppStore((s) => s.addReview);
  const deleteReview = useAppStore((s) => s.deleteReview);
  const navigate = useUI((s) => s.navigate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [adjust, setAdjust] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const sorted = [...reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const latest = sorted[0];
  const older = sorted.slice(1);

  const generate = async () => {
    setLoading(true);
    setError('');
    const controller = new AbortController();
    abort.current = controller;
    try {
      const { plans, logs } = useAppStore.getState();
      const data = buildWeeklyData({ plans, logs, profile, end: today });
      const out = await callClaude({
        apiKey,
        model,
        system: REVIEW_PROMPT,
        messages: [{ role: 'user', content: `Voici mes données de la semaine :\n\n${data.text}\n\nFais mon bilan. Réponds uniquement avec le JSON.` }],
        maxTokens: 8000,
        effort: 'medium',
        signal: controller.signal,
      });
      recordUsage(out.costUsd);
      const parsed = parseReview(out.text);
      if (!parsed) throw new AIError('La réponse de l’IA est illisible. Réessayez.', 'other');
      addReview({ id: uid('rev'), createdAt: new Date().toISOString(), periodStart: data.start, periodEnd: data.end, model, costUsd: out.costUsd, ...parsed });
    } catch (e) {
      if (!(e instanceof AIError && e.kind === 'aborted')) setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-blue/30">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <Sparkles size={18} className="text-blue" /> Bilan de la semaine (IA)
          </p>
          <p className="text-sm text-muted">Analyse vos séances, charges, nutrition, poids et ressentis des 7 derniers jours.</p>
        </div>
      </div>

      {!apiKey ? (
        <Button block onClick={() => navigate('settings')}>
          Ajouter ma clé API pour activer le bilan
        </Button>
      ) : loading ? (
        <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3 text-sm" role="status">
          <Loader2 size={18} className="animate-spin text-blue" /> Analyse de votre semaine… (20 à 60 s)
          <button type="button" className="ml-auto text-muted underline" onClick={() => abort.current?.abort()}>
            Annuler
          </button>
        </div>
      ) : (
        <Button variant="blue" block icon={<Sparkles size={18} />} onClick={generate}>
          {latest?.periodEnd === today ? 'Refaire le bilan' : 'Faire le bilan de la semaine'}
        </Button>
      )}
      {error && (
        <p className="mt-3 flex items-start gap-2 text-sm text-danger" role="alert">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}
        </p>
      )}

      {latest && <ReviewView review={latest} onAdjust={() => setAdjust(latest.recommendations.join('\n'))} onDelete={() => deleteReview(latest.id)} />}

      {older.length > 0 && (
        <div className="mt-3 border-t border-line pt-3">
          <button type="button" onClick={() => setShowOld(!showOld)} className="flex w-full items-center justify-between text-sm font-medium" aria-expanded={showOld}>
            Bilans précédents ({older.length})
            <ChevronDown size={16} className={cx('text-muted transition', showOld && 'rotate-180')} />
          </button>
          {showOld && older.map((r) => <ReviewView key={r.id} review={r} compact onDelete={() => deleteReview(r.id)} />)}
        </div>
      )}

      {adjust !== null && (
        <AIGenerator
          kind="training"
          initialExtra={`Ajuste mon programme en tenant compte de ces recommandations issues de mon bilan de la semaine :\n${adjust}`}
          onClose={() => setAdjust(null)}
        />
      )}
    </Card>
  );
}

function ReviewView({ review, compact, onAdjust, onDelete }: { review: AIReview; compact?: boolean; onAdjust?: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(!compact);
  const section = (title: string, icon: ReactNode, items: string[]) =>
    items.length > 0 && (
      <div>
        <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
          {icon} {title}
        </p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed">
          {items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </div>
    );
  return (
    <div className="mt-3 rounded-2xl bg-surface-2 p-3">
      <button type="button" className="flex w-full items-center justify-between text-left text-xs text-muted" onClick={() => compact && setOpen(!open)}>
        <span>
          Semaine du {formatDayMonth(review.periodStart)} au {formatDayMonth(review.periodEnd)}
          {review.costUsd !== undefined && ` · ${formatUsd(review.costUsd)}`}
        </span>
        {compact && <ChevronDown size={14} className={cx('transition', open && 'rotate-180')} />}
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-3">
          <p className="text-sm leading-relaxed">{review.summary}</p>
          {section('Points forts', <CheckCircle2 size={15} className="text-accent" />, review.positives)}
          {section('À améliorer', <TrendingUp size={15} className="text-warning" />, review.improvements)}
          {section('Pour la semaine prochaine', <Lightbulb size={15} className="text-blue" />, review.recommendations)}
          <div className="flex flex-wrap gap-2">
            {onAdjust && review.recommendations.length > 0 && (
              <Button size="sm" variant="primary" className="whitespace-nowrap" icon={<Wand2 size={15} />} onClick={onAdjust}>
                Ajuster mon programme
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto text-muted"
              icon={<Trash2 size={15} />}
              onClick={async () => {
                if (await confirm({ title: 'Supprimer ce bilan ?', confirmLabel: 'Supprimer', danger: true })) onDelete();
              }}
            >
              Supprimer
            </Button>
          </div>
          <p className="text-[11px] text-muted">Conseils généraux générés par IA, pas un avis médical.</p>
        </div>
      )}
    </div>
  );
}
