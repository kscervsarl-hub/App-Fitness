import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCopy,
  Database,
  Download,
  FileJson,
  FileUp,
  History,
  Info,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
  XCircle,
} from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { confirm } from '../../components/Confirm';
import { Header } from '../../components/Header';
import { Badge, Button, Card, cx, SectionTitle, Segmented, Textarea, Toggle } from '../../components/ui';
import {
  buildAIPrompt,
  buildBackupExport,
  buildPlanExport,
  detectImportMode,
  parseImport,
  PLAN_SECTIONS,
  stringify,
  type ImportMode,
  type ImportResult,
  type PlanSection,
} from '../../lib/importExport';
import type { Logs, Plans, ThemeMode } from '../../lib/types';
import { copyToClipboard, downloadFile, formatLongDate, formatNumber, normalizeName, toISODate } from '../../lib/utils';
import { storageUsageKB } from '../../store/persistence';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';

export function SettingsPage() {
  return (
    <>
      <Header title="Réglages" subtitle="Gestion des plans & sauvegardes" back />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
        <ExportCard />
        <ImportCard />
        <AppearanceCard />
        <TimerCard />
        <DataCard />
        <InstallCard />
      </main>
    </>
  );
}

// ──────────────────────────────────────────────────────────────── Export ──

function ExportCard() {
  const plans = useAppStore((s) => s.plans);
  const logs = useAppStore((s) => s.logs);
  const settings = useAppStore((s) => s.settings);
  const stamp = toISODate();

  const copy = async (text: string, what: string) => {
    if (await copyToClipboard(text)) toast(`${what} copié dans le presse-papiers.`);
    else toast('Copie impossible sur ce navigateur : utilisez le téléchargement.', 'error');
  };

  return (
    <Card>
      <SectionTitle>Exporter</SectionTitle>
      <div className="flex flex-col gap-4">
        <div>
          <p className="flex items-center gap-2 font-semibold">
            <FileJson size={18} className="text-accent" /> Plan actuel uniquement
          </p>
          <p className="mb-3 mt-1 text-sm text-muted">
            Entraînement, diète, suppléments et objectif d’eau — sans historique. Idéal pour demander à une IA de générer le cycle suivant.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button icon={<ClipboardCopy size={17} />} onClick={() => copy(stringify(buildPlanExport(plans)), 'JSON du plan')}>
              Copier
            </Button>
            <Button icon={<Download size={17} />} onClick={() => downloadFile(`fittrack-plan-${stamp}.json`, stringify(buildPlanExport(plans)))}>
              Télécharger
            </Button>
          </div>
          <Button block variant="ghost" className="mt-2 text-blue-strong" icon={<Bot size={18} />} onClick={() => copy(buildAIPrompt(plans), 'Prompt IA + plan')}>
            Copier avec les instructions pour l’IA
          </Button>
        </div>
        <div className="border-t border-line pt-4">
          <p className="flex items-center gap-2 font-semibold">
            <ShieldCheck size={18} className="text-blue" /> Sauvegarde complète
          </p>
          <p className="mb-3 mt-1 text-sm text-muted">
            Plans + tout l’historique : {logs.workouts.length} séance{logs.workouts.length > 1 ? 's' : ''}, {Object.keys(logs.daily).length} jour
            {Object.keys(logs.daily).length > 1 ? 's' : ''} de journal, {logs.body.length} mesure{logs.body.length > 1 ? 's' : ''}.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="blue"
              icon={<Download size={17} />}
              onClick={() => {
                downloadFile(`fittrack-sauvegarde-${stamp}.json`, stringify(buildBackupExport(plans, logs, settings)));
                toast('Sauvegarde complète téléchargée.');
              }}
            >
              Télécharger
            </Button>
            <Button icon={<ClipboardCopy size={17} />} onClick={() => copy(stringify(buildBackupExport(plans, logs, settings)), 'Sauvegarde complète')}>
              Copier
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

// ──────────────────────────────────────────────────────────────── Import ──

const SECTION_LABELS: Record<PlanSection, string> = {
  training: 'Entraînement',
  diet: 'Diète',
  supplements: 'Suppléments',
  hydration: 'Hydratation',
};

function ImportCard() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<ImportMode>('plans');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [selected, setSelected] = useState<Set<PlanSection>>(new Set(PLAN_SECTIONS));
  const fileRef = useRef<HTMLInputElement>(null);
  const plans = useAppStore((s) => s.plans);
  const logs = useAppStore((s) => s.logs);
  const settings = useAppStore((s) => s.settings);
  const replacePlans = useAppStore((s) => s.replacePlans);
  const restoreBackup = useAppStore((s) => s.restoreBackup);

  const analyze = (t = text, m = mode) => {
    const r = parseImport(t, m);
    setResult(r);
    if (r.ok && r.mode === 'plans') setSelected(new Set(Object.keys(r.plans) as PlanSection[]));
  };

  const onText = (t: string, autoAnalyze = false) => {
    setText(t);
    setResult(null);
    const detected = detectImportMode(t);
    const m = detected ?? mode;
    if (detected && detected !== mode) setMode(detected);
    if (autoAnalyze) analyze(t, m);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return toast('Fichier trop volumineux (15 Mo max).', 'error');
    onText(await file.text(), true);
    if (fileRef.current) fileRef.current.value = '';
  };

  const reset = () => {
    setText('');
    setResult(null);
  };

  const apply = async () => {
    if (!result?.ok) return;
    if (result.mode === 'plans') {
      const partial: Partial<Plans> = {};
      for (const k of PLAN_SECTIONS) if (selected.has(k) && result.plans[k]) (partial as Record<string, unknown>)[k] = result.plans[k];
      const keys = Object.keys(partial) as PlanSection[];
      if (!keys.length) return toast('Sélectionnez au moins une section à importer.', 'error');
      const ok = await confirm({
        title: 'Mettre à jour les plans ?',
        message: (
          <>
            <p>Sections remplacées : {keys.map((k) => SECTION_LABELS[k]).join(', ')}.</p>
            <p className="mt-2">Votre historique (séances, charges, adhérence, mesures, notes) est conservé.</p>
          </>
        ),
        confirmLabel: 'Appliquer',
      });
      if (!ok) return;
      replacePlans(partial);
      toast(`Plan mis à jour : ${keys.map((k) => SECTION_LABELS[k]).join(', ')}.`);
      reset();
    } else {
      const ok = await confirm({
        title: 'Restaurer cette sauvegarde ?',
        message: 'Toutes les données actuelles (plans ET historique) seront remplacées par celles du fichier. Cette action est irréversible — exportez d’abord votre sauvegarde actuelle si besoin.',
        confirmLabel: 'Tout remplacer',
        danger: true,
      });
      if (!ok) return;
      restoreBackup(result.plans, result.logs, result.settings);
      toast('Sauvegarde restaurée avec succès.');
      reset();
    }
  };

  return (
    <Card>
      <SectionTitle>Importer un JSON</SectionTitle>
      <div className="flex flex-col gap-3">
        <div role="radiogroup" aria-label="Mode d'import" className="flex flex-col gap-2">
          <ModeOption
            checked={mode === 'plans'}
            onSelect={() => {
              setMode('plans');
              setResult(null);
            }}
            title="Mettre à jour uniquement les plans"
            badge="Recommandé pour un nouveau cycle"
            description="Remplace les séances, repas et/ou suppléments sans effacer l’historique, les graphiques ni les mesures."
          />
          <ModeOption
            checked={mode === 'backup'}
            onSelect={() => {
              setMode('backup');
              setResult(null);
            }}
            title="Restaurer une sauvegarde complète"
            description="Remplace l’ensemble des données (plans + historiques) par le fichier importé."
            danger
          />
        </div>

        <Textarea
          aria-label="Coller un JSON ici"
          placeholder='Coller un JSON ici… (ex. { "type": "fittrack-plan", "plans": { … } })'
          className="min-h-36 font-mono text-xs"
          spellCheck={false}
          value={text}
          onChange={(e) => onText(e.target.value)}
        />
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <div className="grid grid-cols-2 gap-2">
          <Button icon={<FileUp size={17} />} onClick={() => fileRef.current?.click()}>
            Importer un fichier .json
          </Button>
          <Button variant="blue" icon={<Upload size={17} />} onClick={() => analyze()} disabled={!text.trim()}>
            Analyser
          </Button>
        </div>

        {result && !result.ok && (
          <div className="animate-fade rounded-2xl border border-danger/40 bg-danger/10 p-3" role="alert">
            <p className="mb-1 flex items-center gap-2 font-semibold text-danger">
              <XCircle size={18} /> Import impossible
            </p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
              {result.errors.slice(0, 12).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
              {result.errors.length > 12 && <li>… et {result.errors.length - 12} autre(s) erreur(s).</li>}
            </ul>
          </div>
        )}

        {result?.ok && (
          <div className="animate-fade flex flex-col gap-3 rounded-2xl border border-accent/40 bg-accent/5 p-3">
            <p className="flex items-center gap-2 font-semibold text-accent-strong">
              <CheckCircle2 size={18} /> JSON valide — aperçu avant application
            </p>
            {result.warnings.length > 0 && (
              <div className="rounded-xl bg-warning/10 p-2.5 text-sm">
                <p className="mb-1 flex items-center gap-1.5 font-medium text-warning">
                  <AlertTriangle size={15} /> {result.warnings.length} avertissement{result.warnings.length > 1 ? 's' : ''} (corrigé{result.warnings.length > 1 ? 's' : ''} automatiquement)
                </p>
                <ul className="flex list-disc flex-col gap-0.5 pl-5 text-muted">
                  {result.warnings.slice(0, 8).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                  {result.warnings.length > 8 && <li>… et {result.warnings.length - 8} autre(s).</li>}
                </ul>
              </div>
            )}

            {result.mode === 'plans' ? (
              <PlansPreview
                incoming={result.plans}
                current={plans}
                logs={logs}
                selected={selected}
                onToggle={(k) => {
                  const n = new Set(selected);
                  if (n.has(k)) n.delete(k);
                  else n.add(k);
                  setSelected(n);
                }}
              />
            ) : (
              <BackupPreview incoming={result} currentLogs={logs} />
            )}

            <div className="flex gap-2">
              <Button block onClick={reset}>
                Annuler
              </Button>
              <Button block variant={result.mode === 'backup' ? 'danger' : 'primary'} onClick={apply}>
                {result.mode === 'backup' ? 'Tout remplacer' : 'Appliquer'}
              </Button>
            </div>
            {result.mode === 'backup' && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Download size={15} />}
                onClick={() => downloadFile(`fittrack-sauvegarde-avant-restauration-${toISODate()}.json`, stringify(buildBackupExport(plans, logs, settings)))}
              >
                Exporter d’abord mes données actuelles
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function ModeOption({
  checked,
  onSelect,
  title,
  description,
  badge,
  danger,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  description: string;
  badge?: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cx(
        'flex items-start gap-3 rounded-2xl border p-3 text-left transition',
        checked ? (danger ? 'border-danger/60 bg-danger/5' : 'border-accent/60 bg-accent/5') : 'border-line hover:bg-surface-2',
      )}
    >
      <span className={cx('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', checked ? (danger ? 'border-danger' : 'border-accent') : 'border-line')}>
        {checked && <span className={cx('h-2.5 w-2.5 rounded-full', danger ? 'bg-danger' : 'bg-accent')} />}
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 font-semibold">
          {title}
          {badge && <Badge tone="accent">{badge}</Badge>}
        </span>
        <span className="mt-0.5 block text-sm text-muted">{description}</span>
      </span>
    </button>
  );
}

function Diff({ before, after }: { before: string; after: string }) {
  return (
    <span className="text-sm">
      <span className="text-muted line-through decoration-muted/50">{before}</span> → <span className="font-semibold">{after}</span>
    </span>
  );
}

function PlansPreview({
  incoming,
  current,
  logs,
  selected,
  onToggle,
}: {
  incoming: Partial<Plans>;
  current: Plans;
  logs: Logs;
  selected: Set<PlanSection>;
  onToggle: (k: PlanSection) => void;
}) {
  const linked = useMemo(() => {
    if (!incoming.training) return null;
    const logged = new Set(logs.workouts.flatMap((w) => w.exercises.map((e) => normalizeName(e.name))));
    const all = incoming.training.workouts.flatMap((w) => w.exercises);
    return { total: all.length, linked: all.filter((e) => logged.has(normalizeName(e.name))).length };
  }, [incoming.training, logs.workouts]);

  const count = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
  const exCount = (p: Plans['training']) => p.workouts.reduce((n, w) => n + w.exercises.length, 0);

  const rows: { key: PlanSection; content: ReactNode }[] = [];
  if (incoming.training) {
    const t = incoming.training;
    rows.push({
      key: 'training',
      content: (
        <>
          <p className="font-medium">« {t.name} »</p>
          <Diff
            before={`${count(current.training.workouts.length, 'séance')}, ${count(exCount(current.training), 'exercice')}`}
            after={`${count(t.workouts.length, 'séance')}, ${count(exCount(t), 'exercice')}`}
          />
          <ul className="mt-1.5 flex flex-col gap-0.5 text-xs text-muted">
            {t.workouts.map((w) => (
              <li key={w.id}>
                <span className="font-semibold text-fg">{w.name}</span> : {w.exercises.map((e) => e.name).join(', ') || 'aucun exercice'}
              </li>
            ))}
          </ul>
          {linked && linked.total > 0 && logs.workouts.length > 0 && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-accent-strong">
              <History size={13} /> {linked.linked}/{linked.total} exercices reliés à votre historique de charges (même nom).
            </p>
          )}
        </>
      ),
    });
  }
  if (incoming.diet) {
    rows.push({
      key: 'diet',
      content: (
        <>
          <Diff before={count(current.diet.meals.length, 'repas', 'repas')} after={count(incoming.diet.meals.length, 'repas', 'repas')} />
          <p className="mt-1 text-xs text-muted">{incoming.diet.meals.map((m) => m.name).join(' · ') || 'Aucun repas'}</p>
        </>
      ),
    });
  }
  if (incoming.supplements) {
    rows.push({
      key: 'supplements',
      content: (
        <>
          <Diff before={count(current.supplements.length, 'supplément')} after={count(incoming.supplements.length, 'supplément')} />
          <p className="mt-1 text-xs text-muted">{incoming.supplements.map((s) => `${s.name}${s.dosage ? ` (${s.dosage})` : ''}`).join(' · ') || 'Aucun supplément'}</p>
        </>
      ),
    });
  }
  if (incoming.hydration) {
    rows.push({
      key: 'hydration',
      content: <Diff before={`${formatNumber(current.hydration.goalMl)} ml`} after={`${formatNumber(incoming.hydration.goalMl)} ml / jour`} />,
    });
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        {rows.map((r) => (
          <label key={r.key} className={cx('flex cursor-pointer items-start gap-3 rounded-xl border bg-surface p-3 transition', selected.has(r.key) ? 'border-accent/50' : 'border-line opacity-60')}>
            <input type="checkbox" checked={selected.has(r.key)} onChange={() => onToggle(r.key)} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{SECTION_LABELS[r.key]}</p>
              {r.content}
            </div>
          </label>
        ))}
      </div>
      {PLAN_SECTIONS.filter((k) => !incoming[k]).length > 0 && (
        <p className="text-xs text-muted">
          Non présentes dans le fichier (inchangées) : {PLAN_SECTIONS.filter((k) => !incoming[k]).map((k) => SECTION_LABELS[k]).join(', ')}.
        </p>
      )}
      <p className="flex items-start gap-2 text-sm text-muted">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" />
        Historique conservé : {logs.workouts.length} séance(s), {Object.keys(logs.daily).length} jour(s) de journal, {logs.body.length} mesure(s).
      </p>
    </>
  );
}

function BackupPreview({ incoming, currentLogs }: { incoming: Extract<ImportResult, { mode: 'backup' }>; currentLogs: Logs }) {
  const l = incoming.logs;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3 text-sm">
      {incoming.exportedAt && <p className="text-muted">Sauvegarde du {formatLongDate(toISODate(new Date(incoming.exportedAt)))}</p>}
      <p>
        <span className="text-muted">Plans : </span>« {incoming.plans.training.name} » — {incoming.plans.training.workouts.length} séance(s), {incoming.plans.diet.meals.length} repas,{' '}
        {incoming.plans.supplements.length} supplément(s)
      </p>
      <p>
        <span className="text-muted">Séances : </span>
        <Diff before={String(currentLogs.workouts.length)} after={String(l.workouts.length)} />
      </p>
      <p>
        <span className="text-muted">Jours de journal : </span>
        <Diff before={String(Object.keys(currentLogs.daily).length)} after={String(Object.keys(l.daily).length)} />
      </p>
      <p>
        <span className="text-muted">Mesures corporelles : </span>
        <Diff before={String(currentLogs.body.length)} after={String(l.body.length)} />
      </p>
      <p className="mt-1 flex items-start gap-2 text-danger">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" /> Toutes les données actuelles seront remplacées.
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────── Préférences ──

function AppearanceCard() {
  const theme = useAppStore((s) => s.settings.theme);
  const update = useAppStore((s) => s.updateSettings);
  return (
    <Card>
      <SectionTitle>Apparence</SectionTitle>
      <Segmented<ThemeMode>
        value={theme}
        onChange={(t) => update({ theme: t })}
        options={[
          { value: 'dark', label: <><Moon size={16} /> Sombre</> },
          { value: 'light', label: <><Sun size={16} /> Clair</> },
          { value: 'system', label: <><Monitor size={16} /> Système</> },
        ]}
      />
    </Card>
  );
}

function TimerCard() {
  const settings = useAppStore((s) => s.settings);
  const update = useAppStore((s) => s.updateSettings);
  return (
    <Card>
      <SectionTitle>Minuteur de repos</SectionTitle>
      <div className="flex flex-col divide-y divide-line">
        <Toggle checked={settings.autoRestTimer} onChange={(v) => update({ autoRestTimer: v })} label="Lancement automatique" description="Démarre le repos dès qu’une série est validée." />
        <Toggle checked={settings.timerSound} onChange={(v) => update({ timerSound: v })} label="Alerte sonore" description="Trois bips à la fin du repos." />
        <Toggle checked={settings.timerVibrate} onChange={(v) => update({ timerVibrate: v })} label="Vibration" description="Sur les appareils compatibles (Android)." />
      </div>
    </Card>
  );
}

function DataCard() {
  const resetAll = useAppStore((s) => s.resetAll);
  const resetPlans = useAppStore((s) => s.resetPlansToExample);
  const logs = useAppStore((s) => s.logs);
  const plans = useAppStore((s) => s.plans);
  const settings = useAppStore((s) => s.settings);
  const usage = useMemo(() => storageUsageKB(), [logs, plans, settings]);

  return (
    <Card>
      <SectionTitle>Données</SectionTitle>
      <p className="mb-3 flex items-start gap-2 text-sm text-muted">
        <Database size={16} className="mt-0.5 shrink-0" />
        Tout est enregistré automatiquement dans ce navigateur (localStorage, ≈ {formatNumber(usage)} Ko). Plans et historique sont stockés séparément. Pensez à exporter une sauvegarde régulièrement.
      </p>
      <div className="flex flex-col gap-2">
        <Button
          icon={<RotateCcw size={17} />}
          onClick={async () => {
            const ok = await confirm({
              title: 'Recharger le plan d’exemple ?',
              message: 'Les plans actuels (séances, repas, suppléments, objectif d’eau) seront remplacés par l’exemple. L’historique est conservé.',
              confirmLabel: 'Recharger l’exemple',
            });
            if (ok) {
              resetPlans();
              toast('Plan d’exemple rechargé.');
            }
          }}
        >
          Recharger le plan d’exemple
        </Button>
        <Button
          variant="danger"
          icon={<AlertTriangle size={17} />}
          onClick={async () => {
            const ok = await confirm({
              title: 'Tout effacer ?',
              message: `Plans, ${logs.workouts.length} séance(s), journal et mesures seront supprimés définitivement de cet appareil. Exportez une sauvegarde avant si vous souhaitez les garder.`,
              confirmLabel: 'Tout effacer',
              danger: true,
            });
            if (ok) {
              resetAll();
              toast('Toutes les données ont été effacées.', 'info');
            }
          }}
        >
          Effacer toutes les données
        </Button>
      </div>
    </Card>
  );
}

function InstallCard() {
  return (
    <Card>
      <SectionTitle>Installer l’application</SectionTitle>
      <div className="flex flex-col gap-2 text-sm text-muted">
        <p className="flex items-start gap-2">
          <Smartphone size={16} className="mt-0.5 shrink-0" />
          <span>
            <span className="font-medium text-fg">iPhone (Safari) :</span> bouton Partager → « Sur l’écran d’accueil ».
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Smartphone size={16} className="mt-0.5 shrink-0" />
          <span>
            <span className="font-medium text-fg">Android (Chrome) :</span> menu ⋮ → « Installer l’application ».
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Info size={16} className="mt-0.5 shrink-0" />
          Une fois installée, l’application fonctionne hors ligne.
        </p>
      </div>
    </Card>
  );
}
