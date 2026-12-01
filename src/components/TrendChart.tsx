import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '../lib/utils';

export interface Series {
  key: string;
  name: string;
  /** Couleur de la marque (variable CSS) — validée daltonisme dans les 2 thèmes. */
  color: string;
  unit: string;
  /** Lavis à ~10 % sous la courbe (une seule série par graphique). */
  area?: boolean;
  /** Affiche le signe (+/−), pour les variations. */
  signed?: boolean;
}

const fmtValue = (v: number, signed?: boolean, decimals = 2) => `${signed && v > 0 ? '+' : ''}${formatNumber(v, decimals)}`;

export type TrendPoint = { t: number } & Record<string, number | null | undefined>;

const dateFmt = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const longDateFmt = (t: number) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

interface TooltipProps {
  active?: boolean;
  label?: number;
  payload?: { dataKey?: string | number; value?: number }[];
  series: Series[];
}

/** Infobulle : la valeur d'abord (forte), le nom de série ensuite, avec un trait de couleur. */
function ChartTooltip({ active, payload, label, series }: TooltipProps) {
  if (!active || !payload?.length || label === undefined) return null;
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-card">
      <p className="mb-1 text-xs text-muted">{longDateFmt(label)}</p>
      {series.map((s) => {
        const p = payload.find((x) => x.dataKey === s.key);
        if (p?.value === undefined || p.value === null) return null;
        return (
          <div key={s.key} className="flex items-center gap-2">
            <span className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
            <span className="tabular font-semibold text-fg">
              {fmtValue(p.value, s.signed)} {s.unit}
            </span>
            <span className="text-muted">{s.name}</span>
          </div>
        );
      })}
    </div>
  );
}

export function TrendChart({
  data,
  series,
  height = 220,
  endLabels = true,
}: {
  data: TrendPoint[];
  series: Series[];
  height?: number;
  /** Valeur écrite au bout de chaque courbe (à couper quand plusieurs courbes se croisent). */
  endLabels?: boolean;
}) {
  const showAllDots = data.length <= 16;
  const signed = series.some((s) => s.signed);
  const lastIndex = data.length - 1;

  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: endLabels ? 52 : 12, bottom: 0, left: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.14} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeWidth={1} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={dateFmt}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border)' }}
            tickLine={false}
            minTickGap={28}
            padding={{ left: 8, right: 8 }}
          />
          <YAxis
            width={44}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => fmtValue(v, signed, 1)}
            domain={[
              (min: number) => Math.floor(min - Math.max(1, Math.abs(min) * 0.02)),
              (max: number) => Math.ceil(max + Math.max(1, Math.abs(max) * 0.02)),
            ]}
            allowDecimals={false}
          />
          <Tooltip
            content={<ChartTooltip series={series} />}
            cursor={{ stroke: 'var(--muted)', strokeWidth: 1 }}
            isAnimationActive={false}
          />
          {series.map((s) =>
            s.area ? (
              <Area key={`a-${s.key}`} dataKey={s.key} type="monotone" stroke="none" fill={`url(#fill-${s.key})`} connectNulls isAnimationActive={false} tooltipType="none" />
            ) : null,
          )}
          {series.map((s) => (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.name}
              type="monotone"
              stroke={s.color}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              connectNulls
              isAnimationActive={false}
              activeDot={{ r: 5, fill: s.color, stroke: 'var(--surface)', strokeWidth: 2 }}
              dot={(props: { cx?: number; cy?: number; index?: number; value?: number | null }) => {
                const { cx, cy, index, value } = props;
                if (cx === undefined || cy === undefined || value === null || value === undefined) return <g key={`d-${s.key}-${index}`} />;
                // Dernier point *de cette série* (les séries peuvent avoir des trous).
                const lastOfSeries = data.reduce((acc, d, i) => (d[s.key] !== null && d[s.key] !== undefined ? i : acc), lastIndex);
                const isLast = index === lastOfSeries;
                if (!isLast && !showAllDots) return <g key={`d-${s.key}-${index}`} />;
                return (
                  <g key={`d-${s.key}-${index}`}>
                    <circle cx={cx} cy={cy} r={4} fill={s.color} stroke="var(--surface)" strokeWidth={2} />
                    {isLast && endLabels && (
                      <text x={cx + 9} y={cy + 4} fill="var(--text)" fontSize={12} fontWeight={600}>
                        {fmtValue(value, s.signed, 1)}
                      </text>
                    )}
                  </g>
                );
              }}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartLegend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {series.map((s) => (
        <span key={s.key} className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}
