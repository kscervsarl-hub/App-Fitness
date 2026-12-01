import { blobToDataUrl, dataUrlToBlob } from './image';
import type { ID, ISODate, PhotoExport, PhotoPose } from './types';

/**
 * Photos de progression : stockées dans IndexedDB (le localStorage est limité à
 * quelques Mo), uniquement sur l'appareil. Incluses à la demande dans la
 * sauvegarde complète.
 */
const DB_NAME = 'fittrack-media';
const STORE = 'photos';
const CHANGE_EVENT = 'fittrack:photos-changed';

export interface PhotoMeta {
  id: ID;
  date: ISODate;
  pose: PhotoPose;
  note?: string;
  createdAt: string;
  width: number;
  height: number;
  bytes: number;
}

export interface PhotoRecord extends PhotoMeta {
  blob: Blob;
}

export const POSE_LABELS: Record<PhotoPose, string> = {
  front: 'Face',
  side: 'Profil',
  back: 'Dos',
  other: 'Autre',
};

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (!('indexedDB' in globalThis)) return Promise.reject(new Error('Stockage des photos indisponible sur ce navigateur.'));
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Ouverture du stockage des photos impossible.'));
    };
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        let result: T;
        if (req) req.onsuccess = () => (result = req.result);
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error ?? new Error('Erreur du stockage des photos.'));
        tx.onabort = () => reject(tx.error ?? new Error('Stockage plein : supprimez des photos ou exportez une sauvegarde.'));
      }),
  );
}

function notify() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function onPhotosChanged(cb: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, cb);
  return () => window.removeEventListener(CHANGE_EVENT, cb);
}

const sortPhotos = <T extends PhotoMeta>(list: T[]) => list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

export async function listPhotos(): Promise<PhotoRecord[]> {
  return sortPhotos(((await run<PhotoRecord[]>('readonly', (s) => s.getAll())) ?? []).slice());
}

export async function addPhoto(rec: PhotoRecord): Promise<void> {
  await run('readwrite', (s) => s.put(rec));
  notify();
}

export async function updatePhoto(id: ID, patch: Partial<Pick<PhotoMeta, 'date' | 'pose' | 'note'>>): Promise<void> {
  const cur = await run<PhotoRecord | undefined>('readonly', (s) => s.get(id));
  if (!cur) return;
  await run('readwrite', (s) => s.put({ ...cur, ...patch }));
  notify();
}

export async function deletePhoto(id: ID): Promise<void> {
  await run('readwrite', (s) => s.delete(id));
  notify();
}

export async function clearPhotos(): Promise<void> {
  await run('readwrite', (s) => s.clear());
  notify();
}

/** Photos encodées pour la sauvegarde complète JSON. */
export async function exportPhotos(): Promise<PhotoExport[]> {
  const list = await listPhotos();
  return Promise.all(
    list.map(async (p) => ({ id: p.id, date: p.date, pose: p.pose, ...(p.note ? { note: p.note } : {}), dataUrl: await blobToDataUrl(p.blob) })),
  );
}

/** Remplace toutes les photos par celles d'une sauvegarde. */
export async function replacePhotos(list: PhotoExport[]): Promise<void> {
  const records: PhotoRecord[] = [];
  for (const p of list) {
    const blob = await dataUrlToBlob(p.dataUrl);
    const dims = await imageSize(blob).catch(() => ({ width: 0, height: 0 }));
    records.push({ id: p.id, date: p.date, pose: p.pose, note: p.note, createdAt: `${p.date}T12:00:00.000Z`, bytes: blob.size, blob, ...dims });
  }
  await run('readwrite', (s) => {
    s.clear();
    for (const r of records) s.put(r);
  });
  notify();
}

async function imageSize(blob: Blob): Promise<{ width: number; height: number }> {
  const bmp = await createImageBitmap(blob);
  const size = { width: bmp.width, height: bmp.height };
  bmp.close();
  return size;
}

export async function photoStats(): Promise<{ count: number; bytes: number }> {
  try {
    const list = await listPhotos();
    return { count: list.length, bytes: list.reduce((n, p) => n + p.bytes, 0) };
  } catch {
    return { count: 0, bytes: 0 };
  }
}
