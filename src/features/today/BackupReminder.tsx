import { ShieldAlert, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Card } from '../../components/ui';
import { BACKUP_REMINDER_DAYS, buildBackupFile, hasMeaningfulData, shareBackupFile } from '../../lib/backup';
import { daysSince } from '../../lib/training';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';

/**
 * Rappel de sauvegarde : les données ne sont que sur ce téléphone.
 * Affiché quand il n'y a jamais eu de sauvegarde ou qu'elle date de plus de 14 jours.
 */
export function BackupReminder({ today }: { today: string }) {
  const logs = useAppStore((s) => s.logs);
  const plans = useAppStore((s) => s.plans);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [busy, setBusy] = useState(false);

  const age = daysSince(settings.lastBackupAt, today);
  const snoozed = !!settings.backupSnoozeUntil && settings.backupSnoozeUntil.slice(0, 10) > today;
  const due = hasMeaningfulData(logs) && (age === null || age >= BACKUP_REMINDER_DAYS) && !snoozed;
  if (!due) return null;

  const backup = async () => {
    setBusy(true);
    try {
      const f = await buildBackupFile(plans, logs, settings, true);
      const outcome = await shareBackupFile(f.filename, f.json);
      if (outcome === 'cancelled') return;
      updateSettings({ lastBackupAt: new Date().toISOString(), backupSnoozeUntil: undefined });
      toast(outcome === 'shared' ? 'Sauvegarde envoyée. Merci !' : 'Sauvegarde téléchargée. Pensez à la copier ailleurs (Drive, e-mail).');
    } finally {
      setBusy(false);
    }
  };

  const snooze = () => {
    const until = new Date();
    until.setDate(until.getDate() + 3);
    updateSettings({ backupSnoozeUntil: until.toISOString() });
  };

  return (
    <Card className="border-warning/40 bg-warning/5">
      <div className="flex items-start gap-3">
        <ShieldAlert size={22} className="mt-0.5 shrink-0 text-warning" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Sauvegardez vos données</p>
          <p className="mt-0.5 text-sm text-muted">
            Elles ne sont que sur ce téléphone. {age === null ? 'Aucune sauvegarde pour l’instant.' : `Dernière sauvegarde il y a ${age} jours.`} Envoyez-vous une copie (Google Drive, e-mail…) en un geste.
          </p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="primary" icon={<Share2 size={15} />} onClick={backup} disabled={busy}>
              Sauvegarder maintenant
            </Button>
            <Button size="sm" variant="ghost" className="text-muted" onClick={snooze}>
              Plus tard
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
