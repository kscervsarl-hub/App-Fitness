import { Flame } from 'lucide-react';
import { useState } from 'react';
import { NumberCell } from '../../components/NumberCell';
import { Field, Modal, Segmented } from '../../components/ui';
import { platesPerSide, warmupSets } from '../../lib/training';
import { formatNumber } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';

const BARS = [
  { value: '20', label: '20 kg' },
  { value: '15', label: '15 kg' },
  { value: '10', label: '10 kg' },
  { value: '0', label: 'Aucune' },
];

/** Code couleur usuel des disques olympiques (repère visuel, la valeur est toujours écrite). */
const PLATE_COLOR: Record<string, string> = {
  '25': '#e5484d',
  '20': '#3b82f6',
  '15': '#eab308',
  '10': '#22a06b',
  '5': '#e6e9ee',
  '2.5': '#8a94a3',
  '1.25': '#8a94a3',
};

function Plates({ total, bar }: { total: number; bar: number }) {
  const load = platesPerSide(total, bar);
  if (!load.perSide.length) return <span className="text-xs text-muted">Barre seule</span>;
  return (
    <span className="flex flex-col items-end gap-1">
      <span className="flex flex-wrap justify-end gap-1">
        {load.perSide.map((p, i) => (
          <span key={i} className="tabular inline-flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-0.5 text-xs font-semibold">
            <span className="h-2.5 w-1.5 rounded-sm" style={{ background: PLATE_COLOR[String(p)] ?? 'var(--muted)' }} />
            {formatNumber(p, 2)}
          </span>
        ))}
      </span>
      {load.remainder !== 0 && <span className="text-[11px] text-warning">≈ {formatNumber(load.achieved, 2)} kg possible</span>}
    </span>
  );
}

export function WarmupModal({ exerciseName, initialWeight, onClose }: { exerciseName: string; initialWeight: number | null; onClose: () => void }) {
  const bar = useAppStore((s) => s.settings.barWeightKg);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [work, setWork] = useState<number | null>(initialWeight);
  const sets = work ? warmupSets(work, bar) : [];
  const usesBar = bar > 0;

  return (
    <Modal open onClose={onClose} title={`Échauffement — ${exerciseName}`} autoFocus={false}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <Field label="Charge de travail (kg)">
            {(id) => <NumberCell id={id} value={work} onCommit={setWork} placeholder="Ex. : 80" className="text-left text-lg" />}
          </Field>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-muted">Barre (« Aucune » pour haltères ou machine)</p>
          <Segmented value={String(bar)} onChange={(v) => updateSettings({ barWeightKg: Number(v) })} options={BARS} />
        </div>

        {!work ? (
          <p className="text-sm text-muted">Indiquez la charge de vos séries de travail pour obtenir l’échauffement.</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Série</th>
                  <th className="px-2 py-2 text-right font-semibold">Charge</th>
                  <th className="px-2 py-2 text-right font-semibold">Reps</th>
                  {usesBar && <th className="px-3 py-2 text-right font-semibold">Disques / côté</th>}
                </tr>
              </thead>
              <tbody className="tabular">
                {sets.map((s, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-1.5">
                        <Flame size={14} className="text-warning" /> {s.label}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right font-semibold">{formatNumber(s.weight, 2)} kg</td>
                    <td className="px-2 py-2 text-right">{s.reps}</td>
                    {usesBar && (
                      <td className="px-3 py-2 text-right">
                        <Plates total={s.weight} bar={bar} />
                      </td>
                    )}
                  </tr>
                ))}
                <tr className="border-t border-line bg-accent/10">
                  <td className="px-3 py-2 font-semibold">Travail</td>
                  <td className="px-2 py-2 text-right font-bold">{formatNumber(work, 2)} kg</td>
                  <td className="px-2 py-2 text-right text-muted">—</td>
                  {usesBar && (
                    <td className="px-3 py-2 text-right">
                      <Plates total={work} bar={bar} />
                    </td>
                  )}
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted">
          Repos court (≈ 1 min) entre les séries d’échauffement ; elles ne sont pas enregistrées. Disques calculés avec un jeu standard : 25, 20, 15, 10, 5, 2,5 et 1,25 kg.
        </p>
      </div>
    </Modal>
  );
}
