import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { confirm } from '../../components/Confirm';
import { Badge, Button, Card, Field, Input, SectionTitle, Select } from '../../components/ui';
import { AIError, AI_MODELS, formatUsd, testApiKey, type AIModel } from '../../lib/ai';
import { formatLongDate, toISODate } from '../../lib/utils';
import { useAI, usageThisMonth } from '../../store/useAI';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';

export function AICard() {
  const apiKey = useAI((s) => s.apiKey);
  const model = useAI((s) => s.model);
  const usage = useAI((s) => usageThisMonth(s.usage));
  const previous = useAI((s) => s.previousPlans);
  const setApiKey = useAI((s) => s.setApiKey);
  const setModel = useAI((s) => s.setModel);
  const recordUsage = useAI((s) => s.recordUsage);
  const clearPrevious = useAI((s) => s.clearPreviousPlans);
  const replacePlans = useAppStore((s) => s.replacePlans);

  const [draft, setDraft] = useState('');
  const [show, setShow] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const mask = (k: string) => (k.length > 12 ? `${k.slice(0, 7)}…${k.slice(-4)}` : '••••••');

  const test = async (key: string) => {
    setTesting(true);
    setTestResult(null);
    try {
      const out = await testApiKey(key);
      recordUsage(out.costUsd);
      setTestResult({ ok: true, message: 'Clé valide : la connexion à l’IA fonctionne.' });
    } catch (e) {
      setTestResult({ ok: false, message: e instanceof AIError || e instanceof Error ? e.message : String(e) });
    } finally {
      setTesting(false);
    }
  };

  const save = async () => {
    const key = draft.trim();
    if (!key) return;
    if (!key.startsWith('sk-ant-')) {
      toast('Une clé Anthropic commence par « sk-ant- ». Vérifiez ce que vous avez collé.', 'error');
      return;
    }
    setApiKey(key);
    setDraft('');
    toast('Clé enregistrée sur cet appareil.');
    await test(key);
  };

  return (
    <Card>
      <SectionTitle>Intelligence artificielle</SectionTitle>
      <p className="mb-3 text-sm text-muted">
        Génère vos programmes et diètes directement dans l’app. Facultatif : sans clé, tout fonctionne comme avant (import / export JSON).
      </p>

      {apiKey ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
            <span className="flex min-w-0 items-center gap-2 text-sm">
              <KeyRound size={16} className="shrink-0 text-accent" />
              <span className="tabular truncate font-mono">{mask(apiKey)}</span>
            </span>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" onClick={() => test(apiKey)} disabled={testing} icon={testing ? <Loader2 size={15} className="animate-spin" /> : undefined}>
                Tester
              </Button>
              <Button
                size="sm"
                variant="danger"
                icon={<Trash2 size={15} />}
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Supprimer la clé API ?',
                    message: 'Elle sera effacée de cet appareil. Vos plans et votre historique ne sont pas touchés.',
                    confirmLabel: 'Supprimer',
                    danger: true,
                  });
                  if (ok) {
                    setApiKey('');
                    setTestResult(null);
                    toast('Clé supprimée.');
                  }
                }}
              >
                Supprimer
              </Button>
            </div>
          </div>
          {testResult && (
            <p className={`flex items-start gap-2 text-sm ${testResult.ok ? 'text-accent-strong' : 'text-danger'}`} role="status">
              {testResult.ok && <CheckCircle2 size={16} className="mt-0.5 shrink-0" />}
              {testResult.message}
            </p>
          )}

          <Field label="Modèle utilisé" hint={AI_MODELS.find((m) => m.id === model)?.hint}>
            {(id) => (
              <Select id={id} value={model} onChange={(e) => setModel(e.target.value as AIModel)}>
                {AI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} — {m.hint}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2.5 text-sm">
            <span className="text-muted">Dépensé ce mois-ci via l’app (estimation)</span>
            <Badge tone="blue" className="tabular">
              {formatUsd(usage.costUsd)} · {usage.calls} appel{usage.calls > 1 ? 's' : ''}
            </Badge>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Field label="Clé API Anthropic">
            {(id) => (
              <div className="flex gap-2">
                <Input
                  id={id}
                  type={show ? 'text' : 'password'}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="sk-ant-…"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className="font-mono text-sm"
                />
                <Button className="w-11 shrink-0 px-0" onClick={() => setShow(!show)} aria-label={show ? 'Masquer la clé' : 'Afficher la clé'}>
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </Button>
              </div>
            )}
          </Field>
          <Button variant="primary" block onClick={save} disabled={!draft.trim() || testing} icon={testing ? <Loader2 size={17} className="animate-spin" /> : <KeyRound size={17} />}>
            Enregistrer et tester
          </Button>
          {testResult && !testResult.ok && (
            <p className="text-sm text-danger" role="alert">
              {testResult.message}
            </p>
          )}
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-muted">
            <li>Sur console.anthropic.com, créez une clé dans « API keys ».</li>
            <li>Ajoutez quelques dollars de crédits dans « Plans &amp; Billing » (pas d’abonnement).</li>
            <li>Fixez une limite de dépense mensuelle (ex. 2 $) pour rester serein.</li>
          </ol>
        </div>
      )}

      {previous && (
        <div className="mt-3 border-t border-line pt-3">
          <p className="mb-2 text-sm text-muted">
            Plan d’avant la dernière génération IA ({formatLongDate(toISODate(new Date(previous.savedAt)))}) disponible.
          </p>
          <Button
            icon={<RotateCcw size={16} />}
            onClick={async () => {
              const ok = await confirm({
                title: 'Restaurer l’ancien plan ?',
                message: 'Le plan actuel (entraînement, diète, suppléments, eau) sera remplacé par celui d’avant la dernière génération IA. L’historique n’est pas touché.',
                confirmLabel: 'Restaurer',
              });
              if (ok) {
                replacePlans(previous.plans);
                clearPrevious();
                toast('Ancien plan restauré.');
              }
            }}
          >
            Restaurer l’ancien plan
          </Button>
        </div>
      )}

      <p className="mt-3 text-xs text-muted">
        La clé reste sur cet appareil : elle n’est ni dans le code du site, ni dans vos exports JSON. Les requêtes partent directement de votre téléphone vers Anthropic.
      </p>
    </Card>
  );
}
