import { buildBackupExport, stringify } from './importExport';
import { exportPhotos } from './photoStore';
import type { Logs, Plans, Settings } from './types';
import { downloadFile, toISODate } from './utils';

export type BackupOutcome = 'shared' | 'downloaded' | 'cancelled';

/** Fichier de sauvegarde complète (photos de progression en option). */
export async function buildBackupFile(plans: Plans, logs: Logs, settings: Settings, withPhotos: boolean): Promise<{ filename: string; json: string; photos: number }> {
  const photos = withPhotos ? await exportPhotos().catch(() => []) : undefined;
  const json = stringify(buildBackupExport(plans, logs, settings, photos && photos.length ? photos : undefined));
  return { filename: `fittrack-sauvegarde-${toISODate()}.json`, json, photos: photos?.length ?? 0 };
}

/**
 * Envoie la sauvegarde via le menu de partage du téléphone (Google Drive, WhatsApp, e-mail…),
 * ou la télécharge si le partage de fichiers n'est pas disponible.
 */
export async function shareBackupFile(filename: string, json: string): Promise<BackupOutcome> {
  const file = new File([json], filename, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Sauvegarde FitTrack', text: 'Sauvegarde complète de mes données FitTrack.' });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // Partage refusé par le système : on bascule sur le téléchargement.
    }
  }
  downloadFile(filename, json);
  return 'downloaded';
}

/** Vrai quand il y a des données qui méritent d'être sauvegardées. */
export function hasMeaningfulData(logs: Logs): boolean {
  return logs.workouts.length > 0 || logs.body.length > 0 || Object.keys(logs.daily).length >= 3;
}

export const BACKUP_REMINDER_DAYS = 14;
