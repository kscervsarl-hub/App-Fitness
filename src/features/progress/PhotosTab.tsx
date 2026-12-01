import { ArrowLeftRight, Camera, ImagePlus, Images, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { confirm } from '../../components/Confirm';
import { Button, Card, cx, EmptyState, Field, Input, Modal, SectionTitle, Segmented, Select } from '../../components/ui';
import { useToday } from '../../hooks/useToday';
import { resizeImage, type ResizedImage } from '../../lib/image';
import { addPhoto, deletePhoto, listPhotos, onPhotosChanged, POSE_LABELS, updatePhoto, type PhotoRecord } from '../../lib/photoStore';
import type { PhotoPose } from '../../lib/types';
import { daysBetween, formatDayMonth, formatLongDate, formatNumber, uid } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { toast } from '../../store/useToast';

interface PhotoView extends PhotoRecord {
  url: string;
}

/** Charge les photos depuis IndexedDB et gère les URL d'affichage (libérées au démontage). */
function usePhotos() {
  const [photos, setPhotos] = useState<PhotoView[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let urls: string[] = [];
    let alive = true;
    const load = () =>
      listPhotos()
        .then((list) => {
          if (!alive) return;
          urls.forEach((u) => URL.revokeObjectURL(u));
          const views = list.map((p) => ({ ...p, url: URL.createObjectURL(p.blob) }));
          urls = views.map((v) => v.url);
          setPhotos(views);
        })
        .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)));
    void load();
    const off = onPhotosChanged(() => void load());
    return () => {
      alive = false;
      off();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);
  return { photos, error };
}

const POSES: PhotoPose[] = ['front', 'side', 'back', 'other'];

export function PhotosTab() {
  const { photos, error } = usePhotos();
  const body = useAppStore((s) => s.logs.body);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ResizedImage | null>(null);
  const [viewing, setViewing] = useState<PhotoView | null>(null);
  const [pose, setPose] = useState<PhotoPose>('front');
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const [afterId, setAfterId] = useState<string | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPending(await resizeImage(file, 1600, 0.85));
    } catch {
      toast('Impossible de lire cette image.', 'error');
    }
    if (cameraRef.current) cameraRef.current.value = '';
    if (galleryRef.current) galleryRef.current.value = '';
  };

  const ofPose = useMemo(() => (photos ?? []).filter((p) => p.pose === pose), [photos, pose]);
  // Par défaut : la plus ancienne contre la plus récente de la pose choisie.
  const before = ofPose.find((p) => p.id === beforeId) ?? ofPose[ofPose.length - 1];
  const after = ofPose.find((p) => p.id === afterId) ?? ofPose[0];

  const weightNear = (date: string) => {
    const close = body.filter((b) => b.weight !== undefined && Math.abs(daysBetween(b.date, date)) <= 3);
    close.sort((a, b) => Math.abs(daysBetween(a.date, date)) - Math.abs(daysBetween(b.date, date)));
    return close[0]?.weight;
  };

  if (error) return <EmptyState icon={<Images size={30} />} title="Photos indisponibles">{error}</EmptyState>;

  return (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Prendre une photo de progression" />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Importer une photo de progression" data-testid="progress-photo-input" />

      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" icon={<Camera size={18} />} onClick={() => cameraRef.current?.click()}>
          Prendre une photo
        </Button>
        <Button icon={<ImagePlus size={18} />} onClick={() => galleryRef.current?.click()}>
          Depuis la galerie
        </Button>
      </div>

      {photos === null ? null : photos.length === 0 ? (
        <EmptyState icon={<Images size={30} />} title="Aucune photo de progression">
          Prenez une photo de face, de profil et de dos, toutes les 2 à 4 semaines, même lumière et même tenue. Les photos restent sur cet appareil.
        </EmptyState>
      ) : (
        <>
          <Card>
            <SectionTitle>
              <span className="flex items-center gap-2">
                <ArrowLeftRight size={15} /> Avant / après
              </span>
            </SectionTitle>
            <Segmented value={pose} onChange={(p) => { setPose(p); setBeforeId(null); setAfterId(null); }} options={POSES.map((p) => ({ value: p, label: POSE_LABELS[p] }))} className="mb-3" />
            {ofPose.length < 2 ? (
              <p className="text-sm text-muted">Il faut au moins deux photos « {POSE_LABELS[pose].toLowerCase()} » pour comparer.</p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Avant', photo: before, set: setBeforeId },
                    { label: 'Après', photo: after, set: setAfterId },
                  ].map(({ label, photo, set }) => (
                    <div key={label} className="flex flex-col gap-1.5">
                      <Select aria-label={`Photo ${label.toLowerCase()}`} value={photo?.id} onChange={(e) => set(e.target.value)} className="h-9 text-sm">
                        {ofPose.map((p) => (
                          <option key={p.id} value={p.id}>
                            {formatDayMonth(p.date)} {p.date.slice(0, 4)}
                          </option>
                        ))}
                      </Select>
                      {photo && (
                        <button type="button" onClick={() => setViewing(photo)} className="overflow-hidden rounded-xl bg-surface-2">
                          <img src={photo.url} alt={`${label} — ${formatLongDate(photo.date)}`} className="aspect-[3/4] w-full object-cover" />
                        </button>
                      )}
                      <p className="text-center text-xs text-muted">
                        {label}
                        {photo && weightNear(photo.date) !== undefined && ` · ${formatNumber(weightNear(photo.date)!)} kg`}
                      </p>
                    </div>
                  ))}
                </div>
                {before && after && (
                  <p className="mt-2 text-center text-sm font-medium">
                    {Math.abs(daysBetween(before.date, after.date))} jours d’écart
                    {weightNear(before.date) !== undefined && weightNear(after.date) !== undefined &&
                      ` · ${weightNear(after.date)! - weightNear(before.date)! > 0 ? '+' : ''}${formatNumber(weightNear(after.date)! - weightNear(before.date)!)} kg`}
                  </p>
                )}
              </>
            )}
          </Card>

          <div>
            <SectionTitle>Toutes les photos ({photos.length})</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {photos.map((p) => (
                <button key={p.id} type="button" onClick={() => setViewing(p)} className="relative overflow-hidden rounded-xl bg-surface-2">
                  <img src={p.url} alt={`${POSE_LABELS[p.pose]} — ${formatLongDate(p.date)}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 pb-1 pt-4 text-left text-[11px] font-medium text-white">
                    {formatDayMonth(p.date)} · {POSE_LABELS[p.pose]}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Les photos restent sur cet appareil. Elles sont incluses dans la sauvegarde complète (Réglages › Exporter).</p>
          </div>
        </>
      )}

      {pending && <NewPhotoModal image={pending} onClose={() => setPending(null)} />}
      {viewing && <PhotoViewer photo={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function NewPhotoModal({ image, onClose }: { image: ResizedImage; onClose: () => void }) {
  const today = useToday();
  const [date, setDate] = useState(today);
  const [pose, setPose] = useState<PhotoPose>('front');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await addPhoto({
        id: uid('ph'),
        date,
        pose,
        note: note.trim() || undefined,
        createdAt: new Date().toISOString(),
        width: image.width,
        height: image.height,
        bytes: image.blob.size,
        blob: image.blob,
      });
      toast('Photo enregistrée sur l’appareil.');
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Enregistrement impossible.', 'error');
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Nouvelle photo de progression"
      footer={
        <Button variant="primary" block onClick={save} disabled={saving}>
          Enregistrer
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <img src={image.dataUrl} alt="Aperçu" className="max-h-72 w-full rounded-2xl bg-surface-2 object-contain" />
        <Segmented value={pose} onChange={setPose} options={POSES.map((p) => ({ value: p, label: POSE_LABELS[p] }))} />
        <Field label="Date">{(id) => <Input id={id} type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Note (optionnel)">{(id) => <Input id={id} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : à jeun, après la séance…" />}</Field>
      </div>
    </Modal>
  );
}

function PhotoViewer({ photo, onClose }: { photo: PhotoView; onClose: () => void }) {
  const [pose, setPose] = useState<PhotoPose>(photo.pose);
  return (
    <Modal
      open
      onClose={onClose}
      title={formatLongDate(photo.date)}
      footer={
        <Button
          variant="danger"
          block
          icon={<Trash2 size={16} />}
          onClick={async () => {
            const ok = await confirm({ title: 'Supprimer cette photo ?', message: 'Elle sera effacée de cet appareil.', confirmLabel: 'Supprimer', danger: true });
            if (ok) {
              await deletePhoto(photo.id);
              onClose();
            }
          }}
        >
          Supprimer la photo
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <img src={photo.url} alt={`${POSE_LABELS[photo.pose]} — ${formatLongDate(photo.date)}`} className="max-h-[60dvh] w-full rounded-2xl bg-surface-2 object-contain" />
        <Segmented
          value={pose}
          onChange={(p) => {
            setPose(p);
            void updatePhoto(photo.id, { pose: p });
          }}
          options={POSES.map((p) => ({ value: p, label: POSE_LABELS[p] }))}
        />
        {photo.note && <p className={cx('text-sm text-muted')}>{photo.note}</p>}
      </div>
    </Modal>
  );
}
