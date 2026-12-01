import { CameraOff, Loader2, ScanBarcode } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Input, Modal } from '../../components/ui';
import { isValidBarcode } from '../../lib/openFoodFacts';

// API native (Chrome Android) — absente des types DOM standards.
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorCtor {
  new (opts: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

/**
 * Scanner de code-barres : utilise le détecteur natif du navigateur quand il existe
 * (Android), sinon la bibliothèque ZXing (iPhone, ordinateur). Saisie manuelle toujours possible.
 */
export function BarcodeScanner({ onDetected, onClose }: { onDetected: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting');
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  const doneRef = useRef(false);
  // Référence stable : la caméra ne redémarre pas à chaque rendu du parent.
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let zxingStop: (() => void) | undefined;

    const finish = (code: string) => {
      if (doneRef.current) return;
      doneRef.current = true;
      try {
        navigator.vibrate?.(80);
      } catch {
        /* non supporté */
      }
      onDetectedRef.current(code);
    };

    const start = async () => {
      const video = videoRef.current;
      if (!video) return;
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('nocam'), { name: 'NotSupportedError' });
      const constraints: MediaStreamConstraints = { video: { facingMode: { ideal: 'environment' } }, audio: false };

      const Native = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
      const nativeOk = Native ? (await Native.getSupportedFormats().catch(() => [] as string[])).includes('ean_13') : false;

      if (Native && nativeOk) {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (stopped) return;
        video.srcObject = stream;
        await video.play();
        setStatus('scanning');
        const detector = new Native({ formats: FORMATS });
        const loop = async () => {
          if (stopped || doneRef.current) return;
          try {
            const found = await detector.detect(video);
            if (found[0]?.rawValue) return finish(found[0].rawValue);
          } catch {
            /* image pas encore prête */
          }
          timer = setTimeout(loop, 200);
        };
        void loop();
        return;
      }

      const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
      if (stopped) return;
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
      const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
      // Utilise les contrôles passés au rappel : le code peut être lu dès la première image,
      // avant même que decodeFromConstraints ait rendu la main.
      const controls = await reader.decodeFromConstraints(constraints, video, (result, _err, ctrl) => {
        if (result) {
          ctrl.stop();
          finish(result.getText());
        }
      });
      zxingStop = () => controls.stop();
      if (stopped) zxingStop();
      else setStatus('scanning');
    };

    start().catch((e: unknown) => {
      if (stopped) return;
      const name = e instanceof Error ? e.name : '';
      setStatus('error');
      setError(
        name === 'NotAllowedError'
          ? 'Accès à la caméra refusé. Autorisez-le dans les réglages du navigateur, ou saisissez le code ci-dessous.'
          : name === 'NotFoundError' || name === 'OverconstrainedError'
            ? 'Aucune caméra disponible. Saisissez le code ci-dessous.'
            : 'Caméra indisponible sur cet appareil ou ce navigateur. Saisissez le code ci-dessous.',
      );
    });

    return () => {
      stopped = true;
      clearTimeout(timer);
      zxingStop?.();
      stream?.getTracks().forEach((t) => t.stop());
      const v = videoRef.current;
      if (v?.srcObject instanceof MediaStream) v.srcObject.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const submitManual = () => {
    const code = manual.replace(/\D/g, '');
    if (isValidBarcode(code)) onDetected(code);
  };

  return (
    <Modal open onClose={onClose} title="Scanner un code-barres">
      <div className="flex flex-col gap-4">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black">
          <video ref={videoRef} className="h-full w-full object-cover" playsInline muted aria-label="Aperçu de la caméra" />
          {status === 'scanning' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-[38%] w-[78%] rounded-xl border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
          )}
          {status === 'starting' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80">
              <Loader2 className="animate-spin" size={28} />
              <span className="text-sm">Ouverture de la caméra…</span>
            </div>
          )}
          {status === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-white/85">
              <CameraOff size={30} />
              <span className="text-sm">{error}</span>
            </div>
          )}
        </div>
        {status === 'scanning' && <p className="-mt-2 text-center text-sm text-muted">Placez le code-barres dans le cadre, bien éclairé.</p>}
        <div className="flex gap-2">
          <Input
            aria-label="Code-barres"
            inputMode="numeric"
            placeholder="Ou saisissez le code (13 chiffres)"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitManual()}
          />
          <Button variant="primary" className="shrink-0" icon={<ScanBarcode size={18} />} onClick={submitManual} disabled={!isValidBarcode(manual.replace(/\D/g, ''))}>
            OK
          </Button>
        </div>
      </div>
    </Modal>
  );
}
