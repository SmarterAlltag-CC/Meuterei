// Minispiele Teil 3: Schiffs-Minispiele mit Sensoren (Ticket 021).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  angleDiff, bailLevel, compassHeading, courseName, createShakeDetector, randomCourses, randomKnot,
  type KnotStep, type OrientationReading,
} from '../../shared/minigames';
import { vibrate } from '../sound';
import { toast } from '../ui';
import type { MinigameProps } from './index';
import { orientationEventName, requestSensors } from './sensors';

const buzz = (ms: number | number[] = 15) => vibrate(ms);

/** 17 Knoten binden: Seil nach Vorlage über bzw. unter sechs Pfosten führen. */
const POSTS = 6;
export function Knot({ onDone }: MinigameProps) {
  const plan = useMemo(() => randomKnot(POSTS), []);
  const [made, setMade] = useState<KnotStep[]>([]);
  const step = (s: KnotStep) => {
    if (plan[made.length] !== s) {
      buzz([80, 60, 80]);
      toast('Falsch gelegt! Der Knoten rutscht auf. Nochmal von vorn.', true);
      return setMade([]);
    }
    buzz();
    const next = [...made, s];
    setMade(next);
    if (next.length === POSTS) setTimeout(onDone, 400);
  };
  const W = 320, H = 150, gap = W / (POSTS + 1), ropeY = 75;
  const x = (i: number) => gap * (i + 1);
  // Seilstück vom vorigen Pfosten bis hinter den Pfosten i
  const rope = (i: number) => `M ${i === 0 ? 0 : x(i - 1)} ${ropeY} L ${x(i) + gap / 2} ${ropeY}`;
  const arrow = (s: KnotStep) => (s === 'über' ? '▲' : '▼');
  return (
    <div class="col center">
      <div class="card" style={{ background: 'var(--sail)', color: '#3b2a17' }}>
        <p style={{ fontFamily: 'Georgia, serif', margin: 0 }}>Anleitung des Bootsmanns</p>
        <p style={{ fontSize: '1.7rem', letterSpacing: '0.3em', margin: '6px 0 0' }}>
          {plan.map((s, i) => <span style={{ opacity: i < made.length ? 0.3 : 1, color: s === 'über' ? '#2e6b3a' : '#8a2a1e' }}>{arrow(s)}</span>)}
        </p>
        <p style={{ fontSize: '0.8rem', margin: 0 }}>▲ = über den Pfosten · ▼ = unter dem Pfosten durch</p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: '420px', alignSelf: 'center', background: '#2a1a0e', borderRadius: '14px' }}>
        <line x1="0" y1="135" x2={W} y2="135" stroke="#5a3a1e" stroke-width="10" />
        {plan.map((_, i) => {
          const done = i < made.length;
          const under = done && made[i] === 'unter';
          const over = done && made[i] === 'über';
          const current = i === made.length;
          return (
            <g>
              {under && <path d={rope(i)} stroke="#d9c08a" stroke-width="9" stroke-linecap="round" />}
              <rect x={x(i) - 9} y="25" width="18" height="110" rx="5" fill={current ? '#c08a4f' : 'var(--wood)'} stroke={current ? '#fff' : '#3b2a17'} stroke-width="2" />
              {over && <path d={rope(i)} stroke="#f1e4c3" stroke-width="9" stroke-linecap="round" />}
              {done && <text x={x(i)} y="18" fill="#f1e4c3" font-size="12" text-anchor="middle">{made[i]}</text>}
            </g>
          );
        })}
      </svg>
      <p>🪢 Pfosten {Math.min(made.length + 1, POSTS)} von {POSTS}</p>
      <div class="row">
        <button class="big" style={{ flex: 1 }} onClick={() => step('über')}>▲ Über</button>
        <button class="big secondary" style={{ flex: 1 }} onClick={() => step('unter')}>▼ Unter</button>
      </div>
    </div>
  );
}

/** 18 Kompass ausrichten: Handy drehen, bis der Bug auf den gefragten Kurs zeigt. */
const COURSES = 2;
const TOLERANCE = 12;
const HOLD_MS = 2000;
export function Compass({ onDone }: MinigameProps) {
  const courses = useMemo(() => randomCourses(COURSES), []);
  const [mode, setMode] = useState<'start' | 'sensor' | 'manual'>('start');
  const [heading, setHeading] = useState(0);
  const [idx, setIdx] = useState(0);
  const [held, setHeld] = useState(0);
  const headingRef = useRef(0);
  const drag = useRef<number | null>(null);
  const roseRef = useRef<HTMLDivElement>(null);
  const target = courses[Math.min(idx, COURSES - 1)];

  // Sensor: Kompass lesen, leicht glätten. Kommt nichts, auf Fingerbedienung wechseln.
  useEffect(() => {
    if (mode !== 'sensor') return;
    let got = false;
    const ev = orientationEventName();
    const on = (e: Event) => {
      const h = compassHeading(e as unknown as OrientationReading);
      if (h === null) return;
      got = true;
      headingRef.current = (headingRef.current + angleDiff(headingRef.current, h) * 0.35 + 360) % 360;
      setHeading(headingRef.current);
    };
    window.addEventListener(ev, on);
    const t = setTimeout(() => {
      if (got) return;
      toast('Kein Kompass gefunden. Dreh die Kompassrose mit dem Finger.', true);
      setMode('manual');
    }, 2500);
    return () => {
      window.removeEventListener(ev, on);
      clearTimeout(t);
    };
  }, [mode]);

  // Kurs halten
  useEffect(() => {
    if (mode === 'start') return;
    let h = 0;
    const id = setInterval(() => {
      const ok = Math.abs(angleDiff(headingRef.current, courses[idx])) <= TOLERANCE;
      h = ok ? h + 100 : 0;
      setHeld(h);
      if (h < HOLD_MS) return;
      clearInterval(id);
      setHeld(0);
      buzz([40, 40, 40]);
      if (idx + 1 >= COURSES) return onDone();
      toast(`Kurs ${courseName(courses[idx])} liegt an! Nächster Kurs.`);
      setIdx(idx + 1);
    }, 100);
    return () => clearInterval(id);
  }, [mode, idx]);

  const start = async () => {
    const ok = await requestSensors('orientation');
    if (!ok) toast('Ohne Freigabe geht es nur mit dem Finger.', true);
    setMode(ok ? 'sensor' : 'manual');
  };

  // Fingerbedienung: Rose drehen
  const pointerAngle = (e: PointerEvent) => {
    const r = roseRef.current!.getBoundingClientRect();
    return (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
  };
  const down = (e: PointerEvent) => {
    if (mode !== 'manual') return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = pointerAngle(e);
  };
  const move = (e: PointerEvent) => {
    if (drag.current === null) return;
    const a = pointerAngle(e);
    headingRef.current = (headingRef.current - angleDiff(drag.current, a) + 360) % 360;
    drag.current = a;
    setHeading(headingRef.current);
  };
  const up = () => (drag.current = null);

  if (mode === 'start')
    return (
      <div class="col center">
        <p style={{ fontSize: '4rem', margin: 0 }}>🧭</p>
        <p>Halte das Handy flach vor dich, oben ist der Bug. Dreh dich, bis der Bug auf den Kurs zeigt.</p>
        <button class="big" onClick={start}>Kompass starten</button>
        <button class="secondary" onClick={() => setMode('manual')}>Ohne Kompass (mit dem Finger)</button>
      </div>
    );

  const diff = angleDiff(heading, target);
  const onCourse = Math.abs(diff) <= TOLERANCE;
  return (
    <div class="col center">
      <h2 style={{ margin: 0 }}>Kurs: {courseName(target)} ({target}°)</h2>
      <p class="muted" style={{ margin: 0 }}>Kurs {idx + 1} von {COURSES}{mode === 'manual' ? ' · Rose mit dem Finger drehen' : ''}</p>
      <div style={{ position: 'relative', alignSelf: 'center', width: '260px', height: '280px' }}>
        <div style={{ position: 'absolute', left: '50%', top: 0, transform: 'translateX(-50%)', fontSize: '1.6rem', color: onCourse ? 'var(--foam, #7fe3c2)' : 'var(--sail)' }}>▼ Bug</div>
        <div
          ref={roseRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          style={{ position: 'absolute', top: '30px', left: '5px', width: '250px', height: '250px', touchAction: 'none' }}
        >
          <svg viewBox="-100 -100 200 200" style={{ width: '100%', height: '100%', transform: `rotate(${-heading}deg)` }}>
            <circle r="96" fill="#f1e4c3" stroke="var(--wood)" stroke-width="6" />
            {Array.from({ length: 36 }, (_, i) => (
              <line x1="0" y1={i % 9 === 0 ? -78 : -86} x2="0" y2="-92" stroke="#3b2a17" stroke-width={i % 9 === 0 ? 3 : 1} transform={`rotate(${i * 10})`} />
            ))}
            {['N', 'O', 'S', 'W'].map((l, i) => (
              <text x="0" y="-60" font-size="20" font-weight="700" text-anchor="middle" fill={l === 'N' ? '#a1301f' : '#3b2a17'} transform={`rotate(${i * 90})`}>{l}</text>
            ))}
            <polygon points="0,-50 10,0 0,50 -10,0" fill="#3b2a17" opacity="0.25" />
            <g transform={`rotate(${target})`}>
              <polygon points="0,-96 -9,-78 9,-78" fill="#c9a227" stroke="#3b2a17" />
              <text x="0" y="-102" font-size="12" text-anchor="middle" fill="#c9a227">★</text>
            </g>
          </svg>
        </div>
      </div>
      <p style={{ margin: 0 }}>
        {onCourse ? 'Kurs liegt an, halten!' : `${Math.abs(Math.round(diff))}° nach ${diff > 0 ? 'rechts (Steuerbord)' : 'links (Backbord)'} drehen`}
      </p>
      <div class="progress"><div style={{ width: `${(held / HOLD_MS) * 100}%` }} /></div>
    </div>
  );
}

/** 19 Wasser schöpfen: Handy schütteln, bevor der Rumpf vollläuft. */
const BAIL_START = 60;
export function Bail({ onDone }: MinigameProps) {
  const [mode, setMode] = useState<'start' | 'shake' | 'tap'>('start');
  const [level, setLevel] = useState(BAIL_START);
  const [splash, setSplash] = useState(0);
  const pending = useRef(0);
  const scoop = () => {
    pending.current++;
    setSplash((s) => s + 1);
    buzz(20);
  };

  // Schütteln erkennen; kommen keine Bewegungsdaten, auf Tippen wechseln.
  useEffect(() => {
    if (mode !== 'shake') return;
    let got = false;
    const shake = createShakeDetector();
    const on = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (a?.x == null || a.y == null || a.z == null) return;
      got = true;
      if (shake(a.x, a.y, a.z, performance.now())) scoop();
    };
    window.addEventListener('devicemotion', on);
    const t = setTimeout(() => {
      if (got) return;
      toast('Kein Bewegungssensor gefunden. Schöpf durch Tippen.', true);
      setMode('tap');
    }, 2000);
    return () => {
      window.removeEventListener('devicemotion', on);
      clearTimeout(t);
    };
  }, [mode]);

  // Wasser steigt stetig
  useEffect(() => {
    if (mode === 'start') return;
    let last = performance.now();
    let lvl = BAIL_START;
    const id = setInterval(() => {
      const now = performance.now();
      lvl = bailLevel(lvl, now - last, pending.current);
      pending.current = 0;
      last = now;
      if (lvl <= 0) {
        clearInterval(id);
        setLevel(0);
        return onDone();
      }
      if (lvl >= 100) {
        buzz([200, 100, 200]);
        toast('Der Rumpf ist vollgelaufen! Schneller schöpfen.', true);
        lvl = BAIL_START;
      }
      setLevel(lvl);
    }, 100);
    return () => clearInterval(id);
  }, [mode]);

  const start = async () => {
    const ok = await requestSensors('motion');
    if (!ok) toast('Ohne Freigabe geht es nur durch Tippen.', true);
    setMode(ok ? 'shake' : 'tap');
  };

  const hull = (
    <div style={{ height: '220px', width: '100%', maxWidth: '320px', alignSelf: 'center', borderRadius: '0 0 48% 48% / 0 0 60% 60%', border: '6px solid var(--wood)', borderTop: '10px solid var(--wood)', position: 'relative', overflow: 'hidden', background: '#2a1a0e' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${level}%`, background: 'linear-gradient(180deg,#3a7ca5,#1c3a57)', transition: 'height .1s linear' }} />
      <div style={{ position: 'absolute', left: '50%', top: '30%', transform: `translateX(-50%) rotate(${splash % 2 ? -25 : 15}deg)`, fontSize: '3rem', transition: 'transform .1s' }}>🪣</div>
      <div style={{ position: 'absolute', right: '8px', top: '8px', fontWeight: 700, color: level > 80 ? '#ff7a6b' : 'var(--sail)' }}>{Math.round(level)} %</div>
    </div>
  );

  if (mode === 'start')
    return (
      <div class="col center">
        {hull}
        <p>Wir laufen voll! Schüttle das Handy kräftig, um Wasser über Bord zu schöpfen. Ist der Rumpf leer, ist die Aufgabe geschafft.</p>
        <button class="big" onClick={start}>Schöpfen beginnen</button>
        <button class="secondary" onClick={() => setMode('tap')}>Ohne Sensor (tippen)</button>
      </div>
    );

  return (
    <div class="col center">
      {hull}
      <p style={{ fontSize: '1.3rem', textAlign: 'center' }}>{mode === 'shake' ? '📳 Schütteln, schütteln, schütteln!' : 'Tippe, um zu schöpfen!'}</p>
      {mode === 'tap' && (
        <button class="big" style={{ height: '110px', fontSize: '1.5rem' }} onPointerDown={scoop}>SCHÖPFEN!</button>
      )}
    </div>
  );
}
