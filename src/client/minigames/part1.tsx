// Minispiele Teil 1 (Ticket 006).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { QR_ROOM } from '../../shared/game';
import { QrImage, QrScanner, toast } from '../ui';
import { vibrate } from '../sound';
import type { MinigameProps } from './index';

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
const buzz = (ms: number | number[] = 15) => vibrate(ms);

/** 1 Lenzpumpe: 50x tippen. */
export function Pump({ onDone }: MinigameProps) {
  const [n, setN] = useState(0);
  const goal = 50;
  useEffect(() => void (n >= goal && onDone()), [n]);
  const water = 100 - (n / goal) * 100;
  return (
    <div class="col center">
      <div style={{ height: '200px', borderRadius: '14px', border: '3px solid var(--wood)', position: 'relative', overflow: 'hidden', background: '#2a1a0e' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${water}%`, background: 'linear-gradient(180deg,#3a7ca5,#1c3a57)', transition: 'height .1s' }} />
      </div>
      <button class="big" style={{ height: '120px', fontSize: '1.6rem' }} onPointerDown={() => { buzz(); setN((x) => x + 1); }}>
        PUMPEN! {n}/{goal}
      </button>
    </div>
  );
}

/** 2 Ruder halten: 10 s gedrückt halten. */
export function Helm({ onDone }: MinigameProps) {
  const [held, setHeld] = useState(0);
  const start = useRef<number | null>(null);
  const goal = 10_000;
  useEffect(() => {
    const id = setInterval(() => {
      if (start.current === null) return;
      const t = Date.now() - start.current;
      setHeld(t);
      if (t >= goal) {
        start.current = null;
        onDone();
      }
    }, 50);
    return () => clearInterval(id);
  }, []);
  const down = () => (start.current = Date.now());
  const up = () => {
    if (start.current !== null && Date.now() - start.current < goal) toast('Losgelassen! Das Schiff dreht ab. Nochmal.', true);
    start.current = null;
    setHeld(0);
  };
  const pct = Math.min(100, (held / goal) * 100);
  return (
    <div class="col center">
      <div
        onPointerDown={down}
        onPointerUp={up}
        onPointerLeave={up}
        onPointerCancel={up}
        style={{
          width: '220px', height: '220px', borderRadius: '50%', alignSelf: 'center', touchAction: 'none',
          border: '14px dashed var(--wood)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          transform: `rotate(${pct * 3.6}deg)`, background: start.current ? '#d9b36c33' : 'transparent', fontSize: '3rem',
        }}
      >
        ☸
      </div>
      <p>{start.current ? `Halten … ${Math.ceil((goal - held) / 1000)} s` : 'Finger aufs Ruder legen und halten'}</p>
      <div class="progress"><div style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

/** 3 Ankerwinde: ein anderer Spieler scannt diesen Code. Der Server erledigt die Aufgabe. */
export function Winch({ helpCode, onDone }: MinigameProps) {
  return (
    <div class="col center">
      <p>Allein schafft das niemand! Bitte einen Mitspieler, diesen Code mit „QR-Code scannen“ zu scannen.</p>
      <div class="qr"><QrImage data={helpCode} /></div>
      <p class="muted">Die Aufgabe schließt sich von selbst, sobald dir geholfen wurde.</p>
      {helpCode === 'MEU:H:test' && <button class="secondary" onClick={onDone}>Hilfe simulieren (nur im Tester)</button>}
    </div>
  );
}

/** 4 Schatzkiste: 12-stelligen Code eingeben. */
export function Chest({ onDone }: MinigameProps) {
  const secret = useMemo(() => Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join(''), []);
  const [input, setInput] = useState('');
  const press = (d: string) => {
    buzz();
    const next = input + d;
    if (secret[input.length] !== d) {
      toast('Falsche Zahl! Das Schloss klemmt.', true);
      setInput('');
      return;
    }
    setInput(next);
    if (next.length === 12) onDone();
  };
  return (
    <div class="col center">
      <div class="card" style={{ background: 'var(--sail)', color: '#3b2a17', fontFamily: 'Georgia, serif' }}>
        <p>Auf dem Zettel steht:</p>
        <p style={{ fontSize: '1.6rem', letterSpacing: '0.15em', fontWeight: 700 }}>
          {secret.slice(0, 4)} {secret.slice(4, 8)} {secret.slice(8)}
        </p>
      </div>
      <p class="bigcode" style={{ fontSize: '1.4rem', minHeight: '2rem' }}>{input.replace(/./g, '●') || '–'}</p>
      <div class="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', ''].map((d) =>
          d ? <button class="secondary big" onClick={() => press(d)}>{d}</button> : <span />,
        )}
      </div>
    </div>
  );
}

/** 5 Ausguck: 3x rechtzeitig tippen, wenn Land in Sicht ist. */
export function Lookout({ onDone }: MinigameProps) {
  const [state, setState] = useState<'wait' | 'land' | 'idle'>('idle');
  const [hits, setHits] = useState(0);
  const landAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const arm = () => {
    setState('wait');
    timer.current = setTimeout(() => {
      landAt.current = Date.now();
      setState('land');
      buzz(60);
      timer.current = setTimeout(() => {
        toast('Zu langsam! Das Land ist im Nebel verschwunden.', true);
        setState('idle');
      }, 900);
    }, 1500 + Math.random() * 3500);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const tap = () => {
    clearTimeout(timer.current);
    if (state === 'idle') return arm();
    if (state === 'wait') {
      toast('Zu früh! Da war nur eine Welle.', true);
      return setState('idle');
    }
    const h = hits + 1;
    setHits(h);
    if (h >= 3) return onDone();
    toast(`Land gesichtet! ${h}/3`);
    arm();
  };
  const bg = state === 'land' ? 'linear-gradient(180deg,#87c38f,#3fa66b)' : 'linear-gradient(180deg,#1c3a57,#0b1a2b)';
  return (
    <div class="col center">
      <div onPointerDown={tap} style={{ height: '300px', borderRadius: '16px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', fontWeight: 800, touchAction: 'none' }}>
        {state === 'idle' ? 'Tippen zum Ausschauen' : state === 'wait' ? '🔭 Warte …' : '🏝 LAND IN SICHT!'}
      </div>
      <p class="muted">{hits}/3 gesichtet</p>
    </div>
  );
}

/** 15 Kanone laden: bei 90 % stoppen. */
export function Cannon({ onDone }: MinigameProps) {
  const [v, setV] = useState(0);
  const [running, setRunning] = useState(false);
  const raf = useRef(0);
  useEffect(() => {
    if (!running) return;
    const t0 = performance.now();
    const loop = (t: number) => {
      setV((((t - t0) / 1800) * 100) % 110);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [running]);
  const press = () => {
    if (!running) return setRunning(true);
    setRunning(false);
    if (v >= 86 && v <= 94) onDone();
    else toast(v > 94 ? 'Zu viel Pulver! Die Kanone qualmt. Nochmal.' : `Nur ${Math.round(v)} %. Nochmal.`, true);
  };
  return (
    <div class="col center">
      <div style={{ height: '50px', borderRadius: '10px', background: '#ffffff14', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '86%', width: '8%', top: 0, bottom: 0, background: '#3fa66b88' }} />
        <div style={{ height: '100%', width: `${Math.min(v, 100)}%`, background: v > 94 ? 'var(--blood)' : 'var(--brass)' }} />
      </div>
      <p class="bigcode">{Math.min(100, Math.round(v))} %</p>
      <button class="big" onClick={press}>{running ? 'STOPP!' : 'Pulver einfüllen'}</button>
    </div>
  );
}

/** 16 Schiffsinspektion: 3 verschiedene Raum-Codes scannen. */
export function Inspect({ onDone, rooms }: MinigameProps) {
  const [seen, setSeen] = useState<string[]>([]);
  const onCode = (raw: string) => {
    const c = raw.startsWith(QR_ROOM) ? raw.slice(QR_ROOM.length) : raw.trim().toUpperCase();
    const room = rooms.find((r) => r.code === c);
    if (!room) return toast('Das ist kein Raum dieses Schiffs.', true);
    if (seen.includes(room.id)) return toast(`${room.name} hast du schon inspiziert.`, true);
    const next = [...seen, room.id];
    setSeen(next);
    toast(`${room.name} inspiziert (${next.length}/3)`);
    if (next.length >= 3 || next.length >= rooms.length) onDone();
  };
  return (
    <div class="col">
      <p class="center">{seen.length}/3 Räume inspiziert</p>
      <QrScanner onCode={onCode} />
    </div>
  );
}

/** 7 Ladeliste: Fässer 1–20 der Reihe nach antippen. */
export function Cargo({ onDone }: MinigameProps) {
  const order = useMemo(() => shuffle(Array.from({ length: 20 }, (_, i) => i + 1)), []);
  const [next, setNext] = useState(1);
  const [bad, setBad] = useState<number | null>(null);
  const tap = (n: number) => {
    if (n < next) return;
    if (n !== next) {
      setBad(n);
      buzz([40, 40, 40]);
      setTimeout(() => setBad(null), 300);
      return;
    }
    buzz();
    if (n === 20) onDone();
    setNext(n + 1);
  };
  return (
    <div class="grid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
      {order.map((n) => (
        <div class={`tile ${n < next ? 'ok' : ''} ${bad === n ? 'bad' : ''}`} onPointerDown={() => tap(n)} style={{ fontSize: '1.2rem' }}>
          {n < next ? '✓' : `🛢${n}`}
        </div>
      ))}
    </div>
  );
}
