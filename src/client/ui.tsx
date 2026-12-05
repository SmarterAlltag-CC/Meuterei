import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import QRCode from 'qrcode';
import { vibrate } from './sound';
import jsQR from 'jsqr';

export function TopBar(props: { title: string; onBack?: () => void; right?: ComponentChildren }) {
  return (
    <div class="topbar">
      {props.onBack && (
        <button class="back" onClick={props.onBack} aria-label="Zurück">
          ‹
        </button>
      )}
      <h2>{props.title}</h2>
      {props.right}
    </div>
  );
}

/** Tickt jede Sekunde (oder schneller) und liefert die Serverzeit. */
export function useNow(offset = 0, interval = 250): number {
  const [now, setNow] = useState(Date.now() + offset);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + offset), interval);
    return () => clearInterval(id);
  }, [offset, interval]);
  return now;
}

export function secondsLeft(until: number, now: number) {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

export function fmtSecs(s: number) {
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}:${String(s % 60).padStart(2, '0')}` : `${s}s`;
}

export function QrImage(props: { data: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toDataURL(props.data, { margin: 1, width: props.size ?? 400, errorCorrectionLevel: 'M' }).then(setSrc);
  }, [props.data, props.size]);
  return src ? <img src={src} alt="QR-Code" /> : null;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
const toastListeners = new Set<(t: { text: string; err: boolean } | null) => void>();
export function toast(text: string, err = false) {
  toastListeners.forEach((l) => l({ text, err }));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastListeners.forEach((l) => l(null)), 3200);
  vibrate(err ? [80, 60, 80] : 40);
}

export function ToastHost() {
  const [t, setT] = useState<{ text: string; err: boolean } | null>(null);
  useEffect(() => {
    toastListeners.add(setT);
    return () => void toastListeners.delete(setT);
  }, []);
  return t ? <div class={`toast ${t.err ? 'err' : ''}`}>{t.text}</div> : null;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => {
      detect(src: CanvasImageSource): Promise<{ rawValue: string }[]>;
    };
  }
}

/** Kamera-Scanner. Nutzt BarcodeDetector, wenn vorhanden, sonst jsQR. */
export function QrScanner(props: { onCode: (code: string) => void; paused?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  const cb = useRef(props.onCode);
  cb.current = props.onCode;
  const paused = useRef(props.paused);
  paused.current = props.paused;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    let last = '';
    let lastAt = 0;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const detector = window.BarcodeDetector ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;

    const found = (code: string) => {
      const now = Date.now();
      if (paused.current || (code === last && now - lastAt < 2500)) return;
      last = code;
      lastAt = now;
      cb.current(code);
    };

    const loop = async () => {
      if (stopped) return;
      const v = videoRef.current;
      if (v && v.readyState >= 2) {
        try {
          if (detector) {
            const res = await detector.detect(v);
            if (res[0]) found(res[0].rawValue);
          } else {
            const w = 360;
            const h = Math.round((v.videoHeight / v.videoWidth) * w) || w;
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(v, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h);
            const r = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
            if (r?.data) found(r.data);
          }
        } catch {
          /* nächster Frame */
        }
      }
      raf = window.setTimeout(() => requestAnimationFrame(loop), 120);
    };

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = videoRef.current!;
        v.srcObject = s;
        v.setAttribute('playsinline', 'true');
        v.play().catch(() => {});
        loop();
      })
      .catch(() => setError('Kamera nicht verfügbar. Erlaube den Kamerazugriff oder gib den Code unten ein.'));
    if (!navigator.mediaDevices) setError('Kamera nicht verfügbar. Gib den Code unten ein.');

    return () => {
      stopped = true;
      clearTimeout(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div class="col">
      <div class="scanner">
        <video ref={videoRef} muted playsInline />
        <div class="frame" />
      </div>
      {error && <p class="muted center">{error}</p>}
      <form
        class="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) cb.current(manual.trim());
          setManual('');
        }}
      >
        <input
          placeholder="Code von Hand eingeben"
          value={manual}
          onInput={(e) => setManual((e.target as HTMLInputElement).value)}
        />
        <button type="submit" class="secondary" style={{ flex: '0 0 auto' }}>
          OK
        </button>
      </form>
    </div>
  );
}
