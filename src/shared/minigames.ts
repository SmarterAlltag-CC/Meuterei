// Die 19 Minispiele (siehe docs/MINISPIELE.md).

export interface MinigameInfo {
  id: string;
  name: string;
  hint: string;
}

export const MINIGAMES: MinigameInfo[] = [
  { id: 'pump', name: 'Lenzpumpe', hint: '50x tippen, um das Wasser aus dem Rumpf zu pumpen' },
  { id: 'helm', name: 'Ruder halten', hint: '10 Sekunden gedrückt halten' },
  { id: 'winch', name: 'Ankerwinde', hint: 'Ein anderer Spieler muss deinen Code scannen' },
  { id: 'ropes', name: 'Taue spleißen', hint: 'Verbinde die Taue mit den passenden Klampen' },
  { id: 'chest', name: 'Schatzkiste', hint: 'Gib den 12-stelligen Code ein' },
  { id: 'kraken', name: 'Kraken abwehren', hint: 'Triff 15 Tentakel' },
  { id: 'cargo', name: 'Ladeliste', hint: 'Verlade die Fässer 1 bis 20 der Reihe nach' },
  { id: 'lookout', name: 'Ausguck', hint: 'Tippe, sobald Land in Sicht ist' },
  { id: 'sails', name: 'Segel trimmen', hint: 'Halte die Segelspannung im grünen Bereich' },
  { id: 'sort', name: 'Ladung sortieren', hint: 'Sortiere die Ladung in die richtigen Kisten' },
  { id: 'chart', name: 'Seekarte', hint: 'Drehe die Kartenteile, bis der Kurs durchgeht' },
  { id: 'memory', name: 'Flaggen-Memory', hint: 'Finde alle Flaggenpaare' },
  { id: 'colors', name: 'Signalfarben', hint: 'Zeige der Kamera etwas in der gefragten Farbe' },
  { id: 'cook', name: 'Smutje', hint: 'Koche das Rezept in der richtigen Reihenfolge' },
  { id: 'cannon', name: 'Kanone laden', hint: 'Stoppe die Pulverladung bei 90 %' },
  { id: 'inspect', name: 'Schiffsinspektion', hint: 'Scanne 3 verschiedene Räume' },
  { id: 'knot', name: 'Knoten binden', hint: 'Führe das Seil wie vorgegeben über und unter den Pfosten' },
  { id: 'compass', name: 'Kompass ausrichten', hint: 'Dreh dich mit dem Handy, bis der Bug auf den Kurs zeigt' },
  { id: 'bail', name: 'Wasser schöpfen', hint: 'Schüttle das Handy, bevor der Rumpf vollläuft' },
];

export const MINIGAME_IDS = MINIGAMES.map((m) => m.id);

export function minigameInfo(id: string): MinigameInfo {
  return MINIGAMES.find((m) => m.id === id) ?? MINIGAMES[0];
}

// ---- Reine Hilfsfunktionen für die Sensor- und Knoten-Minispiele (Ticket 021) ----

/** Kürzeste Drehung von `from` nach `to` in Grad, Ergebnis in [-180, 180). */
export function angleDiff(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

/** Ausrichtung des Handys, so wie sie Browser melden. */
export interface OrientationReading {
  alpha: number | null;
  absolute?: boolean;
  /** Nur iPhone/iPad (Safari): Kompasskurs, 0 = Norden, im Uhrzeigersinn. */
  webkitCompassHeading?: number;
}

/**
 * Kompasskurs in Grad (0 = Norden, 90 = Osten) oder null, wenn das Gerät keinen
 * echten Nordbezug liefert. Android meldet `alpha` gegen den Uhrzeigersinn.
 */
export function compassHeading(r: OrientationReading): number | null {
  if (typeof r.webkitCompassHeading === 'number' && r.webkitCompassHeading >= 0) return r.webkitCompassHeading % 360;
  if (r.absolute && typeof r.alpha === 'number') return (360 - r.alpha) % 360;
  return null;
}

const COMPASS_POINTS = ['Norden', 'Nordost', 'Osten', 'Südost', 'Süden', 'Südwest', 'Westen', 'Nordwest'];
/** Name der Himmelsrichtung, auf 45° gerundet. */
export function courseName(deg: number): string {
  return COMPASS_POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** Zufällige Kurse (Vielfache von 45°), je zwei mindestens 90° auseinander. */
export function randomCourses(n: number, rng: () => number = Math.random): number[] {
  const out: number[] = [];
  while (out.length < n) {
    const c = Math.floor(rng() * 8) * 45;
    const prev = out[out.length - 1];
    if (prev === undefined || Math.abs(angleDiff(prev, c)) >= 90) out.push(c);
  }
  return out;
}

/**
 * Schüttel-Erkennung: meldet true, wenn die Beschleunigung (inkl. Schwerkraft,
 * m/s²) deutlich von der Ruhe (9,81) abweicht und seit dem letzten Schütteln
 * genug Zeit vergangen ist.
 */
export function createShakeDetector(threshold = 8, cooldownMs = 180) {
  let last = -Infinity;
  return (x: number, y: number, z: number, now: number): boolean => {
    const extra = Math.abs(Math.hypot(x, y, z) - 9.81);
    if (extra < threshold || now - last < cooldownMs) return false;
    last = now;
    return true;
  };
}

export type KnotStep = 'über' | 'unter';
/** Knotenmuster: nie dreimal hintereinander dasselbe, damit man hinschauen muss. */
export function randomKnot(n: number, rng: () => number = Math.random): KnotStep[] {
  const out: KnotStep[] = [];
  for (let i = 0; i < n; i++) {
    let s: KnotStep = rng() < 0.5 ? 'über' : 'unter';
    if (i >= 2 && out[i - 1] === s && out[i - 2] === s) s = s === 'über' ? 'unter' : 'über';
    out.push(s);
  }
  return out;
}

/** Wasserstand beim Schöpfen nach `dtMs`: steigt stetig, jedes Schütteln senkt ihn. */
export function bailLevel(level: number, dtMs: number, shakes: number, risePerSec = 7, perShake = 5): number {
  return Math.max(0, Math.min(100, level + (risePerSec * dtMs) / 1000 - shakes * perShake));
}
