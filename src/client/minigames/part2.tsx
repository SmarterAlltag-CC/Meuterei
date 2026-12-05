// Minispiele Teil 2 (Ticket 007).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { toast } from '../ui';
import { vibrate } from '../sound';
import type { MinigameProps } from './index';

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
const buzz = (ms: number | number[] = 15) => vibrate(ms);

/** 4 Taue spleißen: jedes Tau mit der Klampe gleicher Farbe verbinden. */
const ROPE_COLORS = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6', '#e67e22', '#ecf0f1', '#1abc9c', '#ff6fb5', '#8d6e63'];
export function Ropes({ onDone }: MinigameProps) {
  const right = useMemo(() => shuffle(ROPE_COLORS.map((_, i) => i)), []);
  const [sel, setSel] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const pickRight = (i: number) => {
    if (sel === null || done.has(i)) return;
    if (i !== sel) {
      toast('Falsche Klampe!', true);
      return setSel(null);
    }
    buzz();
    const n = new Set(done).add(i);
    setDone(n);
    setSel(null);
    if (n.size === ROPE_COLORS.length) onDone();
  };
  const dot = (i: number, active: boolean, ok: boolean) => ({
    height: '30px', borderRadius: '8px', background: ROPE_COLORS[i], opacity: ok ? 0.25 : 1,
    outline: active ? '3px solid white' : 'none',
  });
  return (
    <div class="row" style={{ alignItems: 'stretch' }}>
      <div class="col" style={{ gap: '6px' }}>
        {ROPE_COLORS.map((_, i) => <div style={dot(i, sel === i, done.has(i))} onPointerDown={() => !done.has(i) && setSel(i)}>🪢</div>)}
      </div>
      <div class="center" style={{ flex: '0 0 40px', alignSelf: 'center', fontSize: '1.5rem' }}>→</div>
      <div class="col" style={{ gap: '6px' }}>
        {right.map((i) => <div style={dot(i, false, done.has(i))} onPointerDown={() => pickRight(i)}>⚓</div>)}
      </div>
    </div>
  );
}

/** 6 Kraken abwehren: 15 Tentakel treffen. */
export function Kraken({ onDone }: MinigameProps) {
  const [hits, setHits] = useState(0);
  const [pos, setPos] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const spawn = () => {
    setPos(Math.floor(Math.random() * 12));
    clearTimeout(timer.current);
    timer.current = setTimeout(spawn, 1100);
  };
  useEffect(() => {
    spawn();
    return () => clearTimeout(timer.current);
  }, []);
  const hit = (i: number) => {
    if (i !== pos) return;
    buzz(30);
    const h = hits + 1;
    setHits(h);
    if (h >= 15) {
      clearTimeout(timer.current);
      return onDone();
    }
    setPos(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(spawn, 250);
  };
  return (
    <div class="col center">
      <p>💥 {hits}/15 Treffer</p>
      <div class="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', background: 'linear-gradient(180deg,#1c3a57,#06111d)', padding: '8px', borderRadius: '14px' }}>
        {Array.from({ length: 12 }, (_, i) => (
          <div class="tile" style={{ background: 'transparent', fontSize: '2.2rem' }} onPointerDown={() => hit(i)}>
            {pos === i ? '🐙' : '〰'}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 9 Segel trimmen: Spannung 5 s lang im grünen Bereich halten. */
export function Sails({ onDone }: MinigameProps) {
  const [v, setV] = useState(30);
  const [ok, setOk] = useState(0);
  const pressed = useRef(false);
  const state = useRef({ v: 30, ok: 0, wind: 0 });
  useEffect(() => {
    let last = performance.now();
    let raf = 0;
    const loop = (t: number) => {
      const dt = (t - last) / 1000;
      last = t;
      const s = state.current;
      s.wind += (Math.random() - 0.5) * 60 * dt;
      s.wind = Math.max(-25, Math.min(25, s.wind));
      s.v += ((pressed.current ? 45 : -35) + s.wind) * dt;
      s.v = Math.max(0, Math.min(100, s.v));
      if (s.v >= 55 && s.v <= 75) s.ok += dt;
      setV(s.v);
      setOk(s.ok);
      if (s.ok >= 5) return onDone();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const set = (p: boolean) => (pressed.current = p);
  return (
    <div class="col center">
      <div style={{ height: '260px', width: '80px', alignSelf: 'center', borderRadius: '12px', background: '#ffffff14', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: '55%', height: '20%', background: '#3fa66b66' }} />
        <div style={{ position: 'absolute', left: '8px', right: '8px', bottom: `${v}%`, height: '6px', background: 'var(--sail)', borderRadius: '3px' }} />
      </div>
      <p>Im grünen Bereich: {Math.min(5, ok).toFixed(1)} / 5 s</p>
      <button class="big" style={{ touchAction: 'none' }} onPointerDown={() => set(true)} onPointerUp={() => set(false)} onPointerLeave={() => set(false)} onPointerCancel={() => set(false)}>
        ⛵ Gedrückt halten = Segel dichtholen
      </button>
    </div>
  );
}

/** 10 Ladung sortieren: 10 Gegenstände in die richtige Kiste. */
const CARGO = [
  { e: '🍾', k: 'Rum' }, { e: '🥃', k: 'Rum' }, { e: '🍺', k: 'Rum' },
  { e: '💣', k: 'Pulver' }, { e: '🧨', k: 'Pulver' }, { e: '⚫', k: 'Pulver' },
  { e: '🍞', k: 'Proviant' }, { e: '🧀', k: 'Proviant' }, { e: '🍎', k: 'Proviant' }, { e: '🐟', k: 'Proviant' },
];
export function SortCargo({ onDone }: MinigameProps) {
  const items = useMemo(() => shuffle(CARGO), []);
  const [i, setI] = useState(0);
  const put = (k: string) => {
    if (items[i].k !== k) return toast(`${items[i].e} gehört nicht zu ${k}!`, true);
    buzz();
    if (i + 1 >= items.length) return onDone();
    setI(i + 1);
  };
  return (
    <div class="col center">
      <p class="muted">{i + 1}/{items.length}</p>
      <div style={{ fontSize: '5rem' }}>{items[i].e}</div>
      <div class="row">
        {['Rum', 'Pulver', 'Proviant'].map((k) => <button class="secondary big" onClick={() => put(k)}>📦 {k}</button>)}
      </div>
    </div>
  );
}

/** 11 Seekarte: alle Kartenteile so drehen, dass der Pfeil nach Norden zeigt. */
export function Chart({ onDone }: MinigameProps) {
  const [rot, setRot] = useState(() => {
    const r: number[] = Array.from({ length: 9 }, () => Math.floor(Math.random() * 4));
    if (!r.some((x) => x !== 0)) r[4] = 2;
    return r;
  });
  const turn = (i: number) => {
    buzz();
    const r = [...rot];
    r[i] = (r[i] + 1) % 4;
    setRot(r);
    if (r.every((x) => x === 0)) setTimeout(onDone, 300);
  };
  return (
    <div class="col center">
      <p class="muted">Tippe ein Teil, um es zu drehen. Alle Pfeile müssen nach oben (Norden) zeigen.</p>
      <div class="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', background: 'var(--sail)', padding: '8px', borderRadius: '14px' }}>
        {rot.map((r, i) => (
          <div class={`tile ${r === 0 ? 'ok' : ''}`} style={{ fontSize: '2.4rem', color: '#3b2a17', background: r === 0 ? '#c9e4b4' : '#e9d9b0' }} onPointerDown={() => turn(i)}>
            <span style={{ transform: `rotate(${r * 90}deg)`, transition: 'transform .15s', display: 'inline-block' }}>⬆</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 12 Flaggen-Memory: 6 Paare finden. */
const SYMBOLS = ['⚓', '🦜', '🐙', '🧭', '🗺', '🏴‍☠️'];
export function Memory({ onDone }: MinigameProps) {
  const cards = useMemo(() => shuffle([...SYMBOLS, ...SYMBOLS]), []);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || found.has(cards[i])) return;
    buzz();
    const o = [...open, i];
    setOpen(o);
    if (o.length === 2) {
      if (cards[o[0]] === cards[o[1]]) {
        const f = new Set(found).add(cards[i]);
        setFound(f);
        setOpen([]);
        if (f.size === SYMBOLS.length) setTimeout(onDone, 300);
      } else setTimeout(() => setOpen([]), 700);
    }
  };
  return (
    <div class="grid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
      {cards.map((c, i) => {
        const shown = open.includes(i) || found.has(c);
        return <div class={`tile ${found.has(c) ? 'ok' : shown ? 'on' : ''}`} onPointerDown={() => flip(i)}>{shown ? c : '🌊'}</div>;
      })}
    </div>
  );
}

/** 13 Signalfarben: der Kamera etwas in der gefragten Farbe zeigen (1 s halten). */
const COLORS = [
  { name: 'Rot', hue: 0, css: '#e74c3c' },
  { name: 'Gelb', hue: 55, css: '#f1c40f' },
  { name: 'Grün', hue: 125, css: '#2ecc71' },
  { name: 'Blau', hue: 215, css: '#3498db' },
];
function rgbToHsv(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}
export function Colors({ onDone }: MinigameProps) {
  const target = useMemo(() => COLORS[Math.floor(Math.random() * COLORS.length)], []);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [match, setMatch] = useState(0);
  const [sample, setSample] = useState('#000');
  const [err, setErr] = useState('');
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let held = 0;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 24;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' } }).then((s) => {
      if (stopped) return s.getTracks().forEach((t) => t.stop());
      stream = s;
      videoRef.current!.srcObject = s;
      videoRef.current!.play().catch(() => {});
    }).catch(() => setErr('Kamera nicht verfügbar.'));
    const id = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.readyState < 2) return;
      const size = Math.min(v.videoWidth, v.videoHeight) * 0.25;
      ctx.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, 24, 24);
      const d = ctx.getImageData(0, 0, 24, 24).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4;
      r /= n; g /= n; b /= n;
      setSample(`rgb(${r | 0},${g | 0},${b | 0})`);
      const hsv = rgbToHsv(r, g, b);
      const diff = Math.min(Math.abs(hsv.h - target.hue), 360 - Math.abs(hsv.h - target.hue));
      const ok = hsv.s > 0.35 && hsv.v > 0.25 && diff < 28;
      held = ok ? held + 100 : 0;
      setMatch(held);
      if (held >= 1000) {
        clearInterval(id);
        onDone();
      }
    }, 100);
    return () => {
      stopped = true;
      clearInterval(id);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <div class="col center">
      <h2>Zeige etwas in <span style={{ color: target.css }}>{target.name}</span>!</h2>
      <div class="scanner"><video ref={videoRef} muted playsInline /><div class="frame" style={{ inset: '37%' }} /></div>
      {err && <p class="muted">{err}</p>}
      <div class="row">
        <div style={{ flex: '0 0 40px', height: '40px', borderRadius: '8px', background: sample, border: '2px solid white' }} />
        <div class="progress"><div style={{ width: `${match / 10}%` }} /></div>
      </div>
    </div>
  );
}

/** 14 Smutje: Rezept in der richtigen Reihenfolge kochen. */
const INGREDIENTS = ['🐟', '🥔', '🧅', '🧂', '🥕', '🍋', '🫘', '🥚'];
export function Cook({ onDone }: MinigameProps) {
  const recipe = useMemo(() => shuffle(INGREDIENTS).slice(0, 5), []);
  const choices = useMemo(() => shuffle(INGREDIENTS), []);
  const [step, setStep] = useState(0);
  const add = (x: string) => {
    if (recipe[step] !== x) {
      toast('Igitt! Falsche Zutat, der Smutje fängt von vorn an.', true);
      return setStep(0);
    }
    buzz();
    if (step + 1 >= recipe.length) return onDone();
    setStep(step + 1);
  };
  return (
    <div class="col center">
      <div class="card" style={{ background: 'var(--sail)', color: '#3b2a17' }}>
        <p style={{ fontFamily: 'Georgia, serif' }}>Rezept: Labskaus à la Smutje</p>
        <p style={{ fontSize: '2rem' }}>
          {recipe.map((r, i) => <span style={{ opacity: i < step ? 0.3 : 1 }}>{r}</span>)}
        </p>
      </div>
      <p>🍲 {step}/{recipe.length} im Topf</p>
      <div class="grid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        {choices.map((c) => <div class="tile" onPointerDown={() => add(c)}>{c}</div>)}
      </div>
    </div>
  );
}
