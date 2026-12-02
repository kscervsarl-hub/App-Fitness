import { memo } from 'react';
import { describeTargets } from '../lib/muscles';
import type { MuscleId } from '../lib/types';

/**
 * Avatar anatomique schématique (face et dos), dessiné pour l'application.
 * Chaque zone est un muscle ; les principaux sont en couleur pleine, les
 * secondaires en couleur atténuée. Les formes du côté gauche sont dupliquées
 * en miroir pour le côté droit.
 */

type Shape =
  | { kind: 'path'; d: string; muscle?: MuscleId; mirror?: boolean }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rotate?: number; muscle?: MuscleId; mirror?: boolean };

const P = (d: string, muscle?: MuscleId, mirror = true): Shape => ({ kind: 'path', d, muscle, mirror });
const El = (cx: number, cy: number, rx: number, ry: number, muscle?: MuscleId, rotate = 0, mirror = true): Shape => ({ kind: 'ellipse', cx, cy, rx, ry, rotate, muscle, mirror });

// Repère : figure de 100 × 215, axe central x = 50.
const COMMON_NEUTRAL: Shape[] = [
  El(50, 15, 9, 11, undefined, 0, false), // tête
  P('M45.5 25 L54.5 25 L55.5 32 L44.5 32 Z', undefined, false), // cou
  El(19.5, 107, 3.6, 5.2, undefined, 15), // mains
  El(41.5, 156, 4.8, 4.2), // genoux
  El(41.5, 209, 5.5, 3.4), // pieds
];

const FRONT: Shape[] = [
  ...COMMON_NEUTRAL,
  P('M44.5 30.5 L33 38 L45.5 37.5 Z', 'traps'),
  P('M23.5 41 Q19.5 48 22.5 57 Q26 51 27.2 43 Z', 'side_delts'),
  El(33, 45, 6, 8, 'front_delts', -18),
  P('M48.6 38.5 L39 39.5 Q33 44 34.8 53 Q39.5 60 48.6 58.5 Z', 'chest'),
  El(29, 64.5, 4.8, 10, 'biceps', 14),
  El(24, 88, 4.4, 12, 'forearms', 15),
  P('M43.2 60.5 Q37.6 72 38.4 90.5 L43.4 94 Z', 'obliques'),
  P('M44.4 61 h5 v9 h-5 Z M44.4 72 h5 v9.4 h-5 Z M44.4 83.4 h5 v9.4 h-5 Z', 'abs'),
  P('M38.5 95.5 L61.5 95.5 L57.5 106 L42.5 106 Z', undefined, false), // bassin
  P('M37.2 98.5 Q31.8 123 36.6 150.5 L46 150.5 Q48 126 46.2 107 Z', 'quads'),
  P('M46.8 107.5 Q49.2 121 48.4 139 L49.6 131 L49.6 107.5 Z', 'adductors'),
  P('M36.4 162 Q34.2 182 38 202 L45.2 202 Q47.4 182 46.4 162 Z', 'calves'),
];

const BACK: Shape[] = [
  ...COMMON_NEUTRAL,
  P('M50 27.5 L35.5 38 L41 47 L50 67 L59 47 L64.5 38 Z', 'traps', false),
  P('M23.5 41 Q19.5 48 22.5 57 Q26 51 27.2 43 Z', 'side_delts'),
  El(33, 45, 6, 8, 'rear_delts', 18),
  P('M39.6 49.5 L35.6 57.5 L37.6 62.5 L45.2 60.6 Z', 'upper_back'),
  El(29, 64.5, 4.8, 10, 'triceps', 14),
  El(24, 88, 4.4, 12, 'forearms', 15),
  P('M36.6 64.5 Q33.4 77 39.6 92.5 L45.6 94.5 L45.6 70 L44.4 63.6 Z', 'lats'),
  P('M46.6 79.5 h6.8 v15.5 a2 2 0 0 1 -2 2 h-2.8 a2 2 0 0 1 -2 -2 Z', 'lower_back', false),
  P('M49.4 98 L40.6 98 Q35.4 105.5 38.2 114.5 Q43.8 120 49.4 116 Z', 'glutes'),
  P('M37.6 119 Q34.2 135 37.6 150.5 L46 150.5 Q48.2 135 47 121 Z', 'hamstrings'),
  P('M47.6 121 Q49.4 130 48.8 140 L49.6 135 L49.6 121 Z', 'adductors'),
  P('M36.6 161 Q32.4 175 37.2 189 Q41.4 194.5 45.6 189 Q48.4 175 46.4 161 Z', 'calves'),
  P('M38.4 191.5 L45 191.5 L44.6 202.5 L39.2 202.5 Z'), // tibias (neutre)
];

const COLORS = {
  primary: 'var(--accent)',
  secondary: 'color-mix(in srgb, var(--accent) 42%, var(--surface-3))',
  idle: 'var(--surface-3)',
  neutral: 'color-mix(in srgb, var(--surface-3) 60%, transparent)',
};

function renderShape(s: Shape, fill: string, key: string, mirrored: boolean) {
  const transform = mirrored ? 'translate(100 0) scale(-1 1)' : undefined;
  if (s.kind === 'path') return <path key={key} d={s.d} fill={fill} transform={transform} />;
  const rot = s.rotate ? `rotate(${s.rotate} ${s.cx} ${s.cy})` : '';
  return <ellipse key={key} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={fill} transform={[transform, rot].filter(Boolean).join(' ') || undefined} />;
}

/** Intensité 0 → 1 en dégradé d'une seule teinte (du gris de la silhouette vers la couleur d'accent). */
export function heatColor(v: number): string {
  if (!(v > 0)) return COLORS.idle;
  return `color-mix(in srgb, var(--accent) ${Math.round(18 + 82 * Math.min(1, v))}%, var(--surface-3))`;
}

function Figure({ shapes, primary, secondary, heat, x }: { shapes: Shape[]; primary: Set<MuscleId>; secondary: Set<MuscleId>; heat?: Partial<Record<MuscleId, number>>; x: number }) {
  return (
    <g transform={`translate(${x} 0)`} stroke="var(--surface)" strokeWidth={0.8} strokeLinejoin="round">
      {shapes.map((s, i) => {
        const fill = !s.muscle
          ? COLORS.neutral
          : heat
            ? heatColor(heat[s.muscle] ?? 0)
            : primary.has(s.muscle)
              ? COLORS.primary
              : secondary.has(s.muscle)
                ? COLORS.secondary
                : COLORS.idle;
        return (
          <g key={i}>
            {renderShape(s, fill, `a${i}`, false)}
            {s.mirror !== false && renderShape(s, fill, `b${i}`, true)}
          </g>
        );
      })}
    </g>
  );
}

export const MuscleMap = memo(function MuscleMap({
  primary,
  secondary,
  height = 120,
  labels = false,
  className,
  heat,
  ariaLabel,
}: {
  primary: MuscleId[];
  secondary: MuscleId[];
  /** Mode « carte de chaleur » : intensité de 0 à 1 par muscle (remplace principal/secondaire). */
  heat?: Partial<Record<MuscleId, number>>;
  ariaLabel?: string;
  /** Hauteur en pixels ; la largeur suit les proportions. */
  height?: number;
  /** Affiche « Face » et « Dos » sous les silhouettes. */
  labels?: boolean;
  className?: string;
}) {
  const p = new Set(primary);
  const s = new Set(secondary.filter((m) => !p.has(m)));
  const vbH = labels ? 228 : 216;
  return (
    <svg
      viewBox={`0 0 206 ${vbH}`}
      height={height}
      width={(height * 206) / vbH}
      role="img"
      aria-label={ariaLabel ?? `Muscles travaillés — ${describeTargets({ primary, secondary })}`}
      className={className}
    >
      <Figure shapes={FRONT} primary={p} secondary={s} heat={heat} x={0} />
      <Figure shapes={BACK} primary={p} secondary={s} heat={heat} x={106} />
      {labels && (
        <g fill="var(--muted)" fontSize={9} textAnchor="middle" fontFamily="inherit">
          <text x={50} y={225}>
            Face
          </text>
          <text x={156} y={225}>
            Dos
          </text>
        </g>
      )}
    </svg>
  );
});

/** Légende : identité des couleurs, jamais portée par la couleur seule. */
export function MuscleLegend({ primary, secondary, labels }: { primary: MuscleId[]; secondary: MuscleId[]; labels: Record<MuscleId, string> }) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      {primary.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.primary }} /> Principaux
          </span>
          {primary.map((m) => (
            <span key={m} className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-fg">
              {labels[m]}
            </span>
          ))}
        </div>
      )}
      {secondary.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS.secondary }} /> Secondaires
          </span>
          {secondary.map((m) => (
            <span key={m} className="rounded-full bg-surface-3 px-2 py-0.5 text-xs font-medium text-fg">
              {labels[m]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
