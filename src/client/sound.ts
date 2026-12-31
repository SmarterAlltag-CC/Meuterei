// Soundeffekte und Vibration im Schiffs-Stil.
// Alle Klänge werden live mit der Web Audio API erzeugt (keine Audiodateien,
// keine fremden Lizenzen). Vibration über navigator.vibrate (Android, auch in
// der APK). iPhone kennt navigator.vibrate nicht: dort gibt es kurze Haptik
// über den Schalter-Trick von Safari 18, die aber nur bei eigenen Fingertipps
// zuverlässig ist. Für Alarme ist auf dem iPhone der Ton entscheidend.

import { isAudible, type FeedbackEvent } from '../shared/feedback';

const LS_SOUND = 'meuterei.sound';
const LS_VIBRATE = 'meuterei.vibrate';
const LS_AWAKE = 'meuterei.awake';

const flag = (key: string) => localStorage.getItem(key) !== 'aus';
const setFlag = (key: string, on: boolean) => localStorage.setItem(key, on ? 'an' : 'aus');

export const prefs = {
  sound: () => flag(LS_SOUND),
  setSound: (on: boolean) => setFlag(LS_SOUND, on),
  vibrate: () => flag(LS_VIBRATE),
  setVibrate: (on: boolean) => setFlag(LS_VIBRATE, on),
  awake: () => flag(LS_AWAKE),
  setAwake: (on: boolean) => setFlag(LS_AWAKE, on),
};

// ---------------------------------------------------------------------------
// Audio-Grundlagen

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  return ctx;
}

/**
 * Browser spielen Ton erst nach einer Berührung ab. Beim ersten Tippen wird der
 * Audio-Kontext entsperrt. Auf dem iPhone soll der Ton auch bei Lautlos-Schalter
 * kommen (audioSession "playback"), stummschalten geht in der App.
 */
export function initSound() {
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  try {
    if (nav.audioSession) nav.audioSession.type = 'playback';
  } catch {
    /* nicht unterstützt */
  }
  const unlock = () => {
    const c = audio();
    if (!c) return;
    if (c.state !== 'running') void c.resume();
    // Ein stiller Ton schaltet iOS endgültig frei.
    const o = c.createOscillator();
    const g = c.createGain();
    g.gain.value = 0;
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.01);
  };
  for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, unlock, { passive: true });
  // Nach dem Zurückkehren in die App kann der Kontext pausiert sein.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') void ctx.resume();
  });
}

function out(): { c: AudioContext; dest: AudioNode; t: number } | null {
  const c = audio();
  if (!c || !master) return null;
  if (c.state !== 'running') void c.resume();
  return { c, dest: master, t: c.currentTime + 0.03 };
}

/** Hüllkurve: schneller Anschlag, exponentielles Ausklingen. */
function env(c: AudioContext, at: number, peak: number, attack: number, decay: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  return g;
}

function tone(c: AudioContext, dest: AudioNode, at: number, freq: number, dur: number, type: OscillatorType, vol: number, glideTo?: number) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  const g = env(c, at, vol, 0.01, dur);
  o.connect(g).connect(dest);
  o.start(at);
  o.stop(at + dur + 0.05);
}

let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext, at: number, dur: number): AudioBufferSourceNode {
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  s.start(at);
  s.stop(at + dur);
  return s;
}

/** Schiffsglocke: unharmonische Teiltöne mit langem Nachklang. */
function bell(c: AudioContext, dest: AudioNode, at: number, base = 520, vol = 0.35) {
  const partials: [number, number, number][] = [
    // [Verhältnis, Lautstärke, Ausklingen in s]
    [0.5, 0.5, 2.4],
    [1, 1, 1.8],
    [1.19, 0.45, 1.4],
    [1.56, 0.35, 1.1],
    [2, 0.4, 0.9],
    [2.66, 0.25, 0.6],
    [3.4, 0.15, 0.4],
  ];
  for (const [r, v, d] of partials) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = base * r;
    const g = env(c, at, vol * v, 0.004, d);
    o.connect(g).connect(dest);
    o.start(at);
    o.stop(at + d + 0.1);
  }
  // Klöppel-Anschlag
  const n = noise(c, at, 0.04);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 3000;
  const g = env(c, at, vol * 0.4, 0.002, 0.03);
  n.connect(f).connect(g).connect(dest);
}

// ---------------------------------------------------------------------------
// Die Klänge

// Nur Ereignisse, die alle hören dürfen (siehe AUDIBLE in shared/feedback.ts).
// Der eigene Tod hat bewusst keinen Klang.
const SOUNDS: Partial<Record<FeedbackEvent, () => void>> = {
  // Glasen: zwei Doppelschläge der Schiffsglocke, tief und ernst.
  meetingBody() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    tone(c, dest, t, 70, 1.2, 'sine', 0.5, 45); // dumpfer Schlag im Rumpf
    [0, 0.35, 1.1, 1.45].forEach((d) => bell(c, dest, t + d, 440));
  },
  // Notfall: hastiges Läuten der Glocke.
  meetingEmergency() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    for (let i = 0; i < 8; i++) bell(c, dest, t + i * 0.22, 560, 0.28);
  },
  // Leck: gurgelndes Wasser und ein auf- und abschwellendes Horn.
  leak() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    for (let i = 0; i < 3; i++) {
      const at = t + i * 0.7;
      tone(c, dest, at, 220, 0.32, 'sawtooth', 0.22, 330);
      tone(c, dest, at + 0.33, 330, 0.32, 'sawtooth', 0.22, 220);
    }
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.connect(dest);
    for (let i = 0; i < 14; i++) {
      // Blubbern: kurze, steigende Sinus-Blasen
      const at = t + 0.1 + Math.random() * 2;
      const f = 200 + Math.random() * 400;
      tone(c, lp, at, f, 0.08, 'sine', 0.25, f * 2.2);
    }
  },
  // Gestopft: zwei helle Glockenschläge nach oben.
  leakFixed() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    bell(c, dest, t, 660, 0.22);
    bell(c, dest, t + 0.18, 880, 0.22);
  },
  // Sturm: Donnergrollen plus heulender Wind.
  storm() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    const crack = noise(c, t, 3);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2500, t);
    lp.frequency.exponentialRampToValueAtTime(120, t + 2.5);
    const g = env(c, t, 0.9, 0.02, 2.8);
    crack.connect(lp).connect(g).connect(dest);
    const wind = noise(c, t, 3);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 6;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.linearRampToValueAtTime(1200, t + 1.5);
    bp.frequency.linearRampToValueAtTime(500, t + 3);
    const wg = c.createGain();
    wg.gain.setValueAtTime(0.0001, t);
    wg.gain.linearRampToValueAtTime(0.5, t + 1);
    wg.gain.linearRampToValueAtTime(0.0001, t + 3);
    wind.connect(bp).connect(wg).connect(dest);
  },
  // Über Bord: fallender Pfiff und ein Platscher.
  // Abstimmung beginnt: zwei helle Glockenschläge und ein kurzer Signalton.
  voteStart() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    bell(c, dest, t, 880, 0.3);
    bell(c, dest, t + 0.35, 1175, 0.3);
    tone(c, dest, t + 0.75, 660, 0.25, 'triangle', 0.25);
    tone(c, dest, t + 1.0, 990, 0.45, 'triangle', 0.25);
  },
  ejected() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    tone(c, dest, t, 1400, 0.9, 'sine', 0.18, 300);
    const s = noise(c, t + 0.9, 1.2);
    const bp = c.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(4000, t + 0.9);
    bp.frequency.exponentialRampToValueAtTime(300, t + 2);
    const g = env(c, t + 0.9, 0.7, 0.01, 1.1);
    s.connect(bp).connect(g).connect(dest);
  },
  // Sieg: Fanfare in Dur.
  win() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    [392, 523, 659, 784].forEach((f, i) => tone(c, dest, t + i * 0.16, f, 0.3, 'triangle', 0.3));
    tone(c, dest, t + 0.7, 1047, 1.2, 'triangle', 0.3);
    tone(c, dest, t + 0.7, 523, 1.2, 'square', 0.06);
    bell(c, dest, t + 0.7, 784, 0.2);
  },
  // Niederlage: absteigend in Moll.
  lose() {
    const o = out();
    if (!o) return;
    const { c, dest, t } = o;
    [392, 349, 311, 262].forEach((f, i) => tone(c, dest, t + i * 0.3, f, i === 3 ? 1.4 : 0.35, 'triangle', 0.45));
  },
};

// Vibrationsmuster in ms (an, aus, an, …).
const VIBES: Record<FeedbackEvent, number[]> = {
  meetingBody: [600, 150, 600, 150, 600],
  meetingEmergency: [200, 80, 200, 80, 200, 80, 200, 80, 200],
  leak: [300, 100, 300, 100, 300, 100, 300],
  leakFixed: [60, 60, 60],
  storm: [800, 200, 800],
  myDeath: [40, 40, 40], // nur leise, wie „Gemeuchelt!“ beim Meuterer
  voteStart: [150, 80, 150],
  ejected: [400],
  win: [80, 60, 80, 60, 300],
  lose: [500],
};

// ---------------------------------------------------------------------------
// Vibration

let iosSwitch: HTMLLabelElement | null = null;

/** iPhone (Safari 18+): Umschalten eines versteckten Schalters löst ein kurzes Klicken aus. */
function iosTick() {
  if (!iosSwitch) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.id = 'meuterei-haptik';
    const label = document.createElement('label');
    label.htmlFor = input.id;
    label.style.display = 'none';
    input.style.display = 'none';
    document.body.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export function vibrate(pattern: number | number[]) {
  if (!prefs.vibrate()) return;
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
    return;
  }
  // Ohne Vibrations-API: je Puls ein Haptik-Tick (wo es geht).
  const p = Array.isArray(pattern) ? pattern : [pattern];
  let at = 0;
  p.forEach((ms, i) => {
    if (i % 2 === 0) setTimeout(iosTick, at);
    at += ms;
  });
}

/** Ein Ereignis ausspielen: Ton und Vibration, je nach Einstellung. */
export function play(ev: FeedbackEvent) {
  vibrate(VIBES[ev]);
  const sound = SOUNDS[ev];
  if (!prefs.sound() || !isAudible(ev) || !sound) return;
  try {
    sound();
  } catch {
    /* Audio kaputt: Spiel läuft trotzdem weiter */
  }
}

/** Nur den Klang eines Ereignisses spielen (für Wiederholungen ohne Dauervibration). */
export function playSound(ev: FeedbackEvent) {
  const sound = SOUNDS[ev];
  if (!prefs.sound() || !isAudible(ev) || !sound) return;
  try {
    sound();
  } catch {
    /* Audio kaputt: Spiel läuft trotzdem weiter */
  }
}

/** Abstand, in dem Dauer-Alarme wiederholt werden (etwa die Länge des Klangs). */
export const LOOP_MS: Partial<Record<FeedbackEvent, number>> = {
  leak: 2400,
  meetingBody: 3400,
  meetingEmergency: 3400,
};

/** Probehören: nur Ereignisse mit Klang. */
export const ALL_EVENTS = Object.keys(SOUNDS) as FeedbackEvent[];

export const EVENT_NAMES: Record<FeedbackEvent, string> = {
  meetingBody: 'Leiche gefunden',
  meetingEmergency: 'Notfall-Treffen',
  leak: 'Leck (Sabotage)',
  leakFixed: 'Leck gestopft',
  storm: 'Sturm',
  myDeath: 'Du wurdest gemeuchelt',
  voteStart: 'Abstimmung beginnt',
  ejected: 'Über Bord',
  win: 'Sieg',
  lose: 'Niederlage',
};

// ---------------------------------------------------------------------------
// Bildschirm anlassen: Ist das Handy gesperrt, schläft die App und kann weder
// klingen noch vibrieren. Während des Spiels hält ein Wake Lock den Bildschirm an.

type Sentinel = { release: () => Promise<void> };
let lock: Sentinel | null = null;
let wantLock = false;

async function acquire() {
  const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
  if (!wl || lock || !wantLock || document.visibilityState !== 'visible') return;
  try {
    lock = await wl.request('screen');
    (lock as unknown as EventTarget).addEventListener?.('release', () => (lock = null));
  } catch {
    lock = null;
  }
}

document.addEventListener('visibilitychange', () => void acquire());

export function keepAwake(on: boolean) {
  wantLock = on && prefs.awake();
  if (wantLock) void acquire();
  else if (lock) {
    void lock.release().catch(() => {});
    lock = null;
  }
}
