import { ProgressBar } from '../../components/ui';
import { formatNumber } from '../../lib/utils';

/** Couleurs des macros (palette de séries validée daltonisme, même ordre partout). */
export const MACRO_COLORS = { protein: 'var(--series-1)', carbs: 'var(--series-4)', fat: 'var(--series-2)' };

export function MacroBar({ label, value, target, color, unit = 'g' }: { label: string; value: number; target?: number; color: string; unit?: string }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="flex items-center gap-1.5 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {label}
        </span>
        <span className="tabular font-semibold">
          {formatNumber(value)}
          <span className="font-normal text-muted">{target ? ` / ${formatNumber(target)} ${unit}` : ` ${unit}`}</span>
        </span>
      </div>
      <ProgressBar value={target ? value / target : 0} color={color} className="h-1.5" />
    </div>
  );
}

