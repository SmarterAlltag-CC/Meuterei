// Reine Spiellogik. Keine I/O, Zeit und Zufall werden hereingereicht,
// damit alles testbar bleibt. Der Durable Object ruft diese Funktionen auf.

import { MINIGAME_IDS } from './minigames';
import {
  DEFAULT_SETTINGS,
  TASK_BAR_MODES,
  type ClientMsg,
  type GameSettings,
  type GameState,
  type Player,
  type PoolTask,
  type PlayerView,
  type Room,
  type TaskProgress,
  type Winner,
} from './types';

export type Rng = () => number;

export const STORM_MIN_MS = 3 * 60_000;
export const STORM_MAX_MS = 8 * 60_000;
export const RESULT_SHOW_MS = 10_000;
export const MAX_PLAYERS = 30;

export const QR_ROOM = 'MEU:R:';
export const QR_PARROT = 'MEU:P:';
export const QR_HELP = 'MEU:H:';
export const QR_LEAK = 'MEU:L:';

export class GameError extends Error {}

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function log(s: GameState, now: number, text: string) {
  s.log.push({ at: now, text });
  if (s.log.length > 200) s.log.shift();
}

export function createGame(opts: {
  code: string;
  captainKey: string;
  shipId: string;
  shipName: string;
  rooms: Room[];
  parrotCode: string;
  leakCodes: [string, string];
  settings?: Partial<GameSettings>;
}): GameState {
  const s: GameState = {
    code: opts.code,
    captainKey: opts.captainKey,
    shipId: opts.shipId,
    shipName: opts.shipName,
    rooms: opts.rooms,
    parrotCode: opts.parrotCode,
    leakCodes: opts.leakCodes,
    settings: clampSettings({ ...DEFAULT_SETTINGS, ...opts.settings }),
    phase: 'lobby',
    players: [],
    meeting: null,
    lastResult: null,
    leak: null,
    nextLeakAllowedAt: 0,
    storm: null,
    nextStormAt: 0,
    parrotFoundBy: null,
    winner: null,
    winReason: null,
    log: [],
  };
  dropUnknownRooms(s);
  return s;
}

/** Sichere Räume für den Sturm müssen im Spiel aktiv sein. */
function dropUnknownRooms(s: GameState) {
  const ids = new Set(s.rooms.map((r) => r.id));
  s.settings.stormSafeRooms = s.settings.stormSafeRooms.filter((id) => ids.has(id));
}

function strList(v: unknown, max: number): string[] {
  if (!Array.isArray(v)) return [];
  const clean = v.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, 40)).filter(Boolean);
  return [...new Set(clean)].slice(0, max);
}

export function clampSettings(s: GameSettings): GameSettings {
  const c = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, Math.round(Number.isFinite(v) ? v : lo)));
  return {
    tasksPerPlayer: c(s.tasksPerPlayer, 1, 16),
    mutineers: c(s.mutineers, 1, 5),
    killCooldown: c(s.killCooldown, 0, 900),
    leakCountdown: c(s.leakCountdown, 15, 300),
    leakCooldown: c(s.leakCooldown, 30, 1800),
    stormEnabled: !!s.stormEnabled,
    stormCountdown: c(s.stormCountdown, 15, 300),
    gatherSeconds: c(s.gatherSeconds ?? DEFAULT_SETTINGS.gatherSeconds, 5, 120),
    voteSeconds: c(s.voteSeconds, 5, 120),
    emergencyMeetings: c(s.emergencyMeetings, 0, 5),
    ghostLieSeconds: c(s.ghostLieSeconds, 0, 900),
    taskBar: TASK_BAR_MODES.includes(s.taskBar) ? s.taskBar : 'always',
    parrotArea: strList(s.parrotArea, 40),
    stormSafeRooms: strList(s.stormSafeRooms, 60),
  };
}

function findPlayer(s: GameState, id: string): Player {
  const p = s.players.find((x) => x.id === id);
  if (!p) throw new GameError('Du bist nicht in diesem Spiel.');
  return p;
}

function captain(s: GameState, id: string): Player {
  const p = findPlayer(s, id);
  if (!p.isCaptain) throw new GameError('Nur der Kapitän darf das.');
  return p;
}

export function join(
  s: GameState,
  playerId: string,
  name: string,
  captainKey: string | undefined,
): Player {
  const existing = s.players.find((p) => p.id === playerId);
  const isCaptain = !!captainKey && captainKey === s.captainKey;
  if (existing) {
    if (isCaptain) existing.isCaptain = true;
    return existing;
  }
  if (s.phase !== 'lobby') throw new GameError('Das Spiel läuft schon.');
  if (s.players.length >= MAX_PLAYERS) throw new GameError('Das Schiff ist voll.');
  const clean = name.trim().slice(0, 20);
  if (!clean) throw new GameError('Bitte gib einen Namen ein.');
  if (s.players.some((p) => p.name.toLowerCase() === clean.toLowerCase()))
    throw new GameError('Dieser Name ist schon an Bord.');
  const p: Player = {
    id: playerId,
    name: clean,
    alive: true,
    role: 'crew',
    tasks: [],
    isCaptain,
    emergenciesLeft: 0,
    killReadyAt: 0,
    ejected: false,
  };
  s.players.push(p);
  return p;
}

/**
 * Legt den gemeinsamen Aufgaben-Pool an: „Aufgaben pro Spieler“ mal Anzahl
 * der Mannschaft. Wer wie viele davon erledigt, ist egal. Theoretisch könnte
 * ein einziger Spieler alle schaffen. Jeder hat immer eine aktuelle Aufgabe.
 */
export function assignTasks(s: GameState, rng: Rng) {
  const rooms = s.rooms;
  if (rooms.length === 0) throw new GameError('Das Schiff hat keine Räume.');
  const crewCount = s.players.filter((p) => p.role === 'crew').length;
  const n = s.settings.tasksPerPlayer * crewCount;
  const roomOrder: Room[] = [];
  while (roomOrder.length < n) roomOrder.push(...shuffle(rooms, rng));
  const games: string[] = [];
  while (games.length < n) games.push(...shuffle(MINIGAME_IDS, rng));
  s.taskPool = Array.from({ length: n }, (_, i): PoolTask => ({ roomId: roomOrder[i].id, minigame: games[i], doneBy: null }));
  for (const p of s.players) {
    p.tasks = [];
    giveNextTask(s, p, rng);
  }
}

function openPoolTasks(s: GameState): number[] {
  const pool = s.taskPool ?? [];
  return pool.map((_, i) => i).filter((i) => !pool[i].doneBy);
}

/**
 * Gibt einem Spieler die nächste Aufgabe, falls er gerade keine hat.
 * Mannschaft: eine offene Pool-Aufgabe, möglichst eine, die gerade kein anderer
 * hat, und möglichst nicht im selben Raum wie die letzte.
 * Meuterer: eine Tarn-Aufgabe, die genauso aussieht, aber nicht zählt. Es gibt
 * sie, solange die Mannschaft noch offene Aufgaben hat.
 */
function giveNextTask(s: GameState, p: Player, rng: Rng) {
  if (currentTaskIndex(p) >= 0) return;
  const open = openPoolTasks(s);
  if (open.length === 0) return;
  const last = p.tasks[p.tasks.length - 1];
  const pick = <T>(xs: T[]) => xs[Math.floor(rng() * xs.length)];
  if (p.role === 'mutineer') {
    // Geister-Meuterer brauchen keine Tarnung mehr.
    if (!p.alive) return;
    const rs = s.rooms.filter((r) => r.id !== last?.roomId);
    const gs = MINIGAME_IDS.filter((g) => g !== last?.minigame);
    p.tasks.push({ roomId: pick(rs.length ? rs : s.rooms).id, minigame: pick(gs), done: false });
    return;
  }
  const pool = s.taskPool!;
  const held = new Set<number>();
  for (const o of s.players) {
    const j = currentTaskIndex(o);
    if (o !== p && j >= 0 && o.tasks[j].pool !== undefined) held.add(o.tasks[j].pool!);
  }
  const score = (i: number) => (held.has(i) ? 2 : 0) + (pool[i].roomId === last?.roomId ? 1 : 0);
  const best = Math.min(...open.map(score));
  const i = pick(open.filter((x) => score(x) === best));
  p.tasks.push({ roomId: pool[i].roomId, minigame: pool[i].minigame, done: false, pool: i });
}

/** Aufgabe als erledigt verbuchen und die nächste geben. Tarn-Aufgaben zählen nicht. */
function finishTask(s: GameState, p: Player, index: number, now: number, rng: Rng) {
  const t = p.tasks[index];
  t.done = true;
  const pt = t.pool !== undefined && p.role === 'crew' ? s.taskPool?.[t.pool] : undefined;
  if (pt && !pt.doneBy) {
    pt.doneBy = p.id;
    // Wer dieselbe Aufgabe gerade auch hatte, bekommt eine neue.
    for (const o of s.players) {
      const j = currentTaskIndex(o);
      if (o === p || j < 0 || o.tasks[j].pool !== t.pool) continue;
      o.tasks[j].done = true;
      o.tasks[j].taken = true;
      giveNextTask(s, o, rng);
    }
  }
  giveNextTask(s, p, rng);
  if (openPoolTasks(s).length === 0) {
    // Alles erledigt: auch die Meuterer haben dann nichts mehr vorzutäuschen.
    for (const o of s.players) {
      const j = currentTaskIndex(o);
      if (o.role === 'mutineer' && j >= 0) o.tasks.splice(j, 1);
    }
  }
  checkWin(s, now);
}

export function start(s: GameState, byId: string, now: number, rng: Rng) {
  captain(s, byId);
  if (s.phase !== 'lobby') throw new GameError('Das Spiel läuft schon.');
  const n = s.players.length;
  if (n < 3) throw new GameError('Es braucht mindestens 3 Spieler.');
  const mut = Math.min(s.settings.mutineers, Math.floor((n - 1) / 2));
  const order = shuffle(s.players, rng);
  order.forEach((p, i) => {
    p.role = i < mut ? 'mutineer' : 'crew';
    p.alive = true;
    p.ejected = false;
    p.lyingUntil = 0;
    p.emergenciesLeft = s.settings.emergencyMeetings;
    // Meucheln geht sofort ab Spielbeginn, erst danach läuft die Abklingzeit.
    p.killReadyAt = now;
  });
  assignTasks(s, rng);
  s.progressSnapshot = taskProgress(s);
  s.phase = 'playing';
  // Auch ein Leck geht sofort ab Spielbeginn.
  s.nextLeakAllowedAt = now;
  scheduleStorm(s, now, rng);
  log(s, now, `Leinen los! ${n} Spieler, ${mut} Meuterer.`);
}

function scheduleStorm(s: GameState, now: number, rng: Rng) {
  s.nextStormAt = s.settings.stormEnabled
    ? now + STORM_MIN_MS + Math.floor(rng() * (STORM_MAX_MS - STORM_MIN_MS))
    : 0;
}

export function taskProgress(s: GameState): TaskProgress {
  if (s.taskPool) return { done: s.taskPool.filter((t) => t.doneBy).length, total: s.taskPool.length };
  // Spiele, die vor dem gemeinsamen Pool gestartet wurden.
  let done = 0;
  let total = 0;
  for (const p of s.players) {
    if (p.role !== 'crew') continue;
    for (const t of p.tasks) {
      total++;
      if (t.done) done++;
    }
  }
  return { done, total };
}

/** Was alle Spieler vom Crew-Fortschritt sehen, je nach Einstellung `taskBar`. */
export function visibleTaskProgress(s: GameState): (TaskProgress & { live: boolean }) | null {
  if (s.phase === 'lobby') return null;
  if (s.phase === 'ended') return { ...taskProgress(s), live: true };
  const mode = s.settings.taskBar ?? 'always';
  if (mode === 'never') return null;
  if (mode === 'meetings') {
    const snap = s.progressSnapshot ?? { done: 0, total: taskProgress(s).total };
    return { ...snap, live: false };
  }
  return { ...taskProgress(s), live: true };
}

export function aliveCounts(s: GameState) {
  let crew = 0;
  let mutineers = 0;
  for (const p of s.players) {
    if (!p.alive) continue;
    if (p.role === 'mutineer') mutineers++;
    else crew++;
  }
  return { crew, mutineers };
}

function end(s: GameState, winner: Winner, reason: string, now: number) {
  s.phase = 'ended';
  s.winner = winner;
  s.winReason = reason;
  s.meeting = null;
  s.leak = null;
  s.storm = null;
  log(s, now, reason);
}

/** Prüft Siegbedingungen. Gibt true zurück, wenn das Spiel endet. */
export function checkWin(s: GameState, now: number): boolean {
  if (s.phase === 'lobby' || s.phase === 'ended') return false;
  const { crew, mutineers } = aliveCounts(s);
  if (mutineers === 0) {
    end(s, 'crew', 'Alle Meuterer sind von Bord. Die Mannschaft gewinnt!', now);
    return true;
  }
  if (mutineers >= crew) {
    end(s, 'mutineers', 'Die Meuterer haben das Schiff übernommen!', now);
    return true;
  }
  const tp = taskProgress(s);
  if (tp.total > 0 && tp.done >= tp.total && s.parrotFoundBy) {
    end(s, 'crew', 'Alle Aufgaben erledigt und der Papagei ist gefunden. Die Mannschaft gewinnt!', now);
    return true;
  }
  return false;
}

function requirePlaying(s: GameState) {
  if (s.phase !== 'playing') throw new GameError('Das geht gerade nicht.');
}

export function currentTaskIndex(p: Player): number {
  return p.tasks.findIndex((t) => !t.done);
}

/** Toter, der noch als Leiche liegt und erst nach der Liegezeit als Geist weiterspielt. */
export function isLyingDown(p: Player, now: number): boolean {
  return !p.alive && !!p.lyingUntil && now < p.lyingUntil;
}

const LYING_MSG = 'Du liegst noch als Leiche. Warte auf das Signal, dann spukst du als Geist weiter.';

export function completeTask(s: GameState, playerId: string, index: number, now: number, rng: Rng) {
  if (s.phase !== 'playing' && s.phase !== 'meeting') throw new GameError('Das Spiel läuft nicht.');
  const p = findPlayer(s, playerId);
  if (isLyingDown(p, now)) throw new GameError(LYING_MSG);
  const t = p.tasks[index];
  if (!t) throw new GameError('Diese Aufgabe gibt es nicht.');
  if (index !== currentTaskIndex(p)) {
    if (t.taken) throw new GameError('Diese Aufgabe hat schon jemand anderes erledigt.');
    throw new GameError('Das ist nicht deine aktuelle Aufgabe.');
  }
  finishTask(s, p, index, now, rng);
}

export function kill(s: GameState, playerId: string, now: number) {
  requirePlaying(s);
  const p = findPlayer(s, playerId);
  if (p.role !== 'mutineer' || !p.alive) throw new GameError('Das darfst du nicht.');
  if (now < p.killReadyAt) throw new GameError('Dein Entermesser ist noch nicht bereit.');
  p.killReadyAt = now + s.settings.killCooldown * 1000;
}

export function markDead(s: GameState, playerId: string, now: number) {
  if (s.phase !== 'playing' && s.phase !== 'meeting') throw new GameError('Das Spiel läuft nicht.');
  const p = findPlayer(s, playerId);
  if (!p.alive) return;
  p.alive = false;
  // Während der Fahrt bleibt die Leiche die eingestellte Zeit liegen. In der
  // Zeit können die Meuterer weiter zuschlagen. Beginnt vorher eine
  // Besprechung, ist die Leiche gefunden und die Liegezeit vorbei.
  p.lyingUntil = s.phase === 'playing' ? now + s.settings.ghostLieSeconds * 1000 : 0;
  log(s, now, `${p.name} ist gefallen.`);
  if (s.meeting) {
    delete s.meeting.votes[p.id];
    // Fehlte nur noch der Tote im Schiffsbauch, endet der Alarm jetzt.
    const m = s.meeting;
    if (m.stage === 'gather' && aliveIds(s).every((id) => m.present.includes(id))) startDiscussion(s);
    if (m.stage === 'vote' && aliveIds(s).every((id) => m.votes[id])) return finishMeeting(s, now);
  }
  checkWin(s, now);
}

export function callMeeting(
  s: GameState,
  playerId: string,
  reason: 'body' | 'emergency',
  now: number,
) {
  requirePlaying(s);
  const p = findPlayer(s, playerId);
  if (!p.alive) throw new GameError('Geister können keine Besprechung einberufen.');
  if (reason === 'emergency') {
    if (p.emergenciesLeft <= 0) throw new GameError('Du hast keine Notfall-Besprechung mehr.');
    p.emergenciesLeft--;
  }
  s.meeting = {
    reason,
    calledBy: p.id,
    stage: 'gather',
    gatherEndsAt: now + s.settings.gatherSeconds * 1000,
    voteEndsAt: 0,
    // Wer die Besprechung einberuft, steht schon im Schiffsbauch.
    present: [p.id],
    votes: {},
  };
  s.phase = 'meeting';
  s.progressSnapshot = taskProgress(s);
  s.leak = null;
  s.storm = null;
  // Mit der Besprechung werden alle Leichen eingesammelt: ab jetzt spuken sie.
  for (const x of s.players) x.lyingUntil = 0;
  log(s, now, reason === 'body' ? `${p.name} hat eine Leiche gefunden!` : `${p.name} ruft alle in den Schiffsbauch!`);
}

function aliveIds(s: GameState): string[] {
  return s.players.filter((x) => x.alive).map((x) => x.id);
}

/** Ende des Alarms: Übersicht zeigen, in echt diskutieren. */
function startDiscussion(s: GameState) {
  if (s.meeting) s.meeting.stage = 'discuss';
}

/** Ein Spieler ist im Schiffsbauch angekommen. Sind alle Lebenden da, endet der Alarm vorzeitig. */
export function arriveAtMeeting(s: GameState, playerId: string) {
  if (s.phase !== 'meeting' || !s.meeting) throw new GameError('Es läuft keine Besprechung.');
  const p = findPlayer(s, playerId);
  const m = s.meeting;
  if (!m.present.includes(p.id)) m.present.push(p.id);
  if (m.stage === 'gather' && aliveIds(s).every((id) => m.present.includes(id))) startDiscussion(s);
}

/** Irgendein Lebender drückt „Abstimmen“: Jetzt läuft der kurze Abstimm-Timer. */
export function startVote(s: GameState, playerId: string, now: number) {
  if (s.phase !== 'meeting' || !s.meeting) throw new GameError('Es läuft keine Besprechung.');
  const p = findPlayer(s, playerId);
  if (!p.alive) throw new GameError('Geister stimmen nicht ab.');
  const m = s.meeting;
  if (m.stage === 'vote') return;
  if (m.stage === 'gather') throw new GameError('Wartet, bis alle im Schiffsbauch sind.');
  m.stage = 'vote';
  m.voteEndsAt = now + s.settings.voteSeconds * 1000;
  log(s, now, `${p.name} eröffnet die Abstimmung.`);
}

export function vote(s: GameState, playerId: string, target: string, now: number) {
  if (s.phase !== 'meeting' || !s.meeting) throw new GameError('Es läuft keine Abstimmung.');
  if (s.meeting.stage !== 'vote') throw new GameError('Die Abstimmung hat noch nicht begonnen.');
  const p = findPlayer(s, playerId);
  if (!p.alive) throw new GameError('Geister stimmen nicht ab.');
  if (s.meeting.votes[p.id]) throw new GameError('Du hast schon abgestimmt.');
  if (target !== 'skip') {
    const t = s.players.find((x) => x.id === target);
    if (!t || !t.alive) throw new GameError('Für diesen Spieler kannst du nicht stimmen.');
  }
  s.meeting.votes[p.id] = target;
  if (aliveIds(s).every((id) => s.meeting!.votes[id])) finishMeeting(s, now);
}

export function finishMeeting(s: GameState, now: number) {
  const m = s.meeting;
  if (!m) return;
  const tally: Record<string, number> = {};
  for (const p of s.players) {
    if (!p.alive) continue;
    const v = m.votes[p.id] ?? 'skip';
    tally[v] = (tally[v] ?? 0) + 1;
  }
  // Absolute Mehrheit: mehr als die Hälfte aller Lebenden. Enthaltungen (auch
  // wer nicht abgestimmt hat) zählen mit, wirken also wie Stimmen dagegen.
  const voters = Object.values(tally).reduce((a, b) => a + b, 0);
  let ejected: Player | null = null;
  for (const [k, n] of Object.entries(tally)) {
    if (k !== 'skip' && n * 2 > voters) ejected = s.players.find((p) => p.id === k) ?? null;
  }
  if (ejected) {
    ejected.alive = false;
    ejected.ejected = true;
    log(s, now, `${ejected.name} geht über Bord.`);
  } else {
    log(s, now, 'Niemand geht über Bord.');
  }
  s.lastResult = {
    ejectedId: ejected?.id ?? null,
    ejectedRole: ejected?.role ?? null,
    tally,
    until: now + RESULT_SHOW_MS,
  };
  s.meeting = null;
  s.phase = 'playing';
  // Nach einer Besprechung bekommen Meuterer ihre Abklingzeit neu,
  // und der nächste Sturm kommt frühestens nach STORM_MIN_MS.
  for (const p of s.players) {
    if (p.role === 'mutineer') p.killReadyAt = Math.max(p.killReadyAt, now + s.settings.killCooldown * 1000);
  }
  if (s.nextStormAt) s.nextStormAt = Math.max(s.nextStormAt, now + STORM_MIN_MS);
  checkWin(s, now);
}

export function startLeak(s: GameState, playerId: string, now: number) {
  requirePlaying(s);
  const p = findPlayer(s, playerId);
  // Auch Geister-Meuterer dürfen Lecks schlagen, sobald sie nicht mehr als Leiche liegen.
  if (p.role !== 'mutineer') throw new GameError('Das darfst du nicht.');
  if (isLyingDown(p, now)) throw new GameError(LYING_MSG);
  if (s.leak || s.storm) throw new GameError('Gerade ist schon Alarm.');
  if (now < s.nextLeakAllowedAt) throw new GameError('Ein neues Leck geht noch nicht.');
  s.leak = { endsAt: now + s.settings.leakCountdown * 1000, fixed: [false, false] };
  s.nextLeakAllowedAt = now + s.settings.leakCooldown * 1000;
  log(s, now, 'Leck im Rumpf!');
}

export interface ScanOutcome {
  ok: boolean;
  message: string;
  taskIndex?: number;
}

/** Ein Spieler hat einen QR-Code gescannt. */
export function scan(s: GameState, playerId: string, raw: string, now: number, rng: Rng): ScanOutcome {
  if (s.phase !== 'playing') return { ok: false, message: 'Gerade läuft kein Spiel.' };
  const p = findPlayer(s, playerId);
  if (isLyingDown(p, now)) return { ok: false, message: LYING_MSG };
  let code = raw.trim();
  if (!code.startsWith('MEU:')) {
    // Von Hand eingegebener Code (steht auch unter jedem gedruckten QR-Code).
    const c = code.toUpperCase();
    code = c === s.parrotCode ? QR_PARROT + c : s.leakCodes.includes(c) ? QR_LEAK + c : QR_ROOM + c;
  }
  const msgs: string[] = [];

  if (code.startsWith(QR_HELP)) {
    const otherId = code.slice(QR_HELP.length);
    const other = s.players.find((x) => x.id === otherId);
    if (!other) return { ok: false, message: 'Unbekannter Spieler-Code.' };
    if (other.id === p.id) return { ok: false, message: 'Du kannst dir nicht selbst helfen.' };
    const i = currentTaskIndex(other);
    if (i >= 0 && other.tasks[i].minigame === 'winch') {
      finishTask(s, other, i, now, rng);
      return { ok: true, message: `Du hast ${other.name} an der Ankerwinde geholfen!` };
    }
    return { ok: false, message: `${other.name} braucht gerade keine Hilfe.` };
  }

  if (code.startsWith(QR_PARROT)) {
    if (code.slice(QR_PARROT.length) !== s.parrotCode) return { ok: false, message: 'Dieser Papagei gehört zu einem anderen Schiff.' };
    if (s.parrotFoundBy) return { ok: false, message: 'Der Papagei wurde schon gefunden.' };
    s.parrotFoundBy = p.id;
    log(s, now, `${p.name} hat den Papagei gefunden!`);
    checkWin(s, now);
    return { ok: true, message: 'Du hast den Papagei gefunden!' };
  }

  if (code.startsWith(QR_LEAK)) {
    const i = s.leakCodes.indexOf(code.slice(QR_LEAK.length));
    if (i < 0) return { ok: false, message: 'Diese Leck-Stelle gehört zu einem anderen Schiff.' };
    if (!s.leak) return { ok: false, message: 'Hier ist gerade alles dicht.' };
    if (!p.alive) return { ok: false, message: 'Geister können keine Lecks stopfen.' };
    if (s.leak.fixed[i]) return { ok: false, message: 'Diese Stelle ist schon gestopft. Schnell zur anderen!' };
    s.leak.fixed[i] = true;
    if (s.leak.fixed.every(Boolean)) {
      s.leak = null;
      log(s, now, 'Das Leck ist gestopft.');
      return { ok: true, message: 'Beide Stellen gestopft. Das Schiff ist gerettet!' };
    }
    return { ok: true, message: 'Eine Stelle gestopft! Jetzt noch die andere.' };
  }

  if (!code.startsWith(QR_ROOM)) return { ok: false, message: 'Das ist kein Meuterei-Code.' };
  const room = s.rooms.find((r) => r.code === code.slice(QR_ROOM.length));
  if (!room) return { ok: false, message: 'Dieser Raum ist in diesem Spiel nicht aktiv.' };

  const safeRooms = s.settings.stormSafeRooms ?? [];
  if (s.storm && p.alive && !s.storm.safe.includes(p.id) && safeRooms.length && !safeRooms.includes(room.id)) {
    // Dieser Raum schützt nicht. Erst in Sicherheit, dann weiter Aufgaben.
    const names = s.rooms.filter((r) => safeRooms.includes(r.id)).map((r) => r.name);
    return { ok: false, message: `${room.name} schützt nicht vor dem Sturm! Schnell in: ${names.join(', ')}.` };
  }
  if (s.storm && p.alive && !s.storm.safe.includes(p.id)) {
    s.storm.safe.push(p.id);
    msgs.push('Du hast dich vor dem Sturm in Sicherheit gebracht.');
    if (s.players.filter((x) => x.alive).every((x) => s.storm!.safe.includes(x.id))) {
      s.storm = null;
      scheduleStorm(s, now, rng);
      msgs.push('Der Sturm ist überstanden!');
    }
  }

  const i = currentTaskIndex(p);
  if (i >= 0 && p.tasks[i].roomId === room.id) {
    return { ok: true, message: msgs.join(' ') || `Aufgabe in ${room.name} gestartet.`, taskIndex: i };
  }
  if (msgs.length) return { ok: true, message: msgs.join(' ') };
  return { ok: false, message: i >= 0 ? `Hier (${room.name}) ist gerade nichts für dich zu tun.` : 'Du hast alle Aufgaben erledigt.' };
}

/** Zeitgesteuerte Ereignisse. Gibt true zurück, wenn sich etwas geändert hat. */
export function tick(s: GameState, now: number, rng: Rng): boolean {
  let changed = false;
  if (s.lastResult && now >= s.lastResult.until) {
    s.lastResult = null;
    changed = true;
  }
  if (s.phase === 'meeting' && s.meeting) {
    const m = s.meeting;
    if (m.stage === 'gather' && now >= m.gatherEndsAt) {
      startDiscussion(s);
      return true;
    }
    if (m.stage === 'vote' && now >= m.voteEndsAt) {
      finishMeeting(s, now);
      return true;
    }
  }
  if (s.phase !== 'playing') return changed;
  if (s.leak && now >= s.leak.endsAt) {
    end(s, 'mutineers', 'Das Leck wurde nicht gestopft. Das Schiff sinkt, die Meuterer gewinnen!', now);
    return true;
  }
  if (s.storm && now >= s.storm.endsAt) {
    const lost = s.players.filter((p) => p.alive && !s.storm!.safe.includes(p.id));
    for (const p of lost) {
      p.alive = false;
      log(s, now, `${p.name} wurde vom Sturm über Bord gespült.`);
    }
    s.storm = null;
    scheduleStorm(s, now, rng);
    checkWin(s, now);
    return true;
  }
  if (!s.storm && !s.leak && s.nextStormAt && now >= s.nextStormAt) {
    s.storm = { endsAt: now + s.settings.stormCountdown * 1000, safe: [] };
    s.nextStormAt = 0;
    log(s, now, 'Sturm! Alle an Deck!');
    return true;
  }
  return changed;
}

/** Nächster Zeitpunkt, zu dem tick() etwas tun muss. */
export function nextDeadline(s: GameState): number | null {
  const ts: number[] = [];
  if (s.lastResult) ts.push(s.lastResult.until);
  if (s.phase === 'meeting' && s.meeting) {
    if (s.meeting.stage === 'gather') ts.push(s.meeting.gatherEndsAt);
    if (s.meeting.stage === 'vote') ts.push(s.meeting.voteEndsAt);
  }
  if (s.phase === 'playing') {
    if (s.leak) ts.push(s.leak.endsAt);
    if (s.storm) ts.push(s.storm.endsAt);
    else if (s.nextStormAt) ts.push(s.nextStormAt);
  }
  return ts.length ? Math.min(...ts) : null;
}

export function viewFor(s: GameState, playerId: string, now: number): PlayerView {
  const me = s.players.find((p) => p.id === playerId) ?? null;
  const ended = s.phase === 'ended';
  const meMut = me?.role === 'mutineer' && s.phase !== 'lobby';
  return {
    code: s.code,
    shipName: s.shipName,
    rooms: s.rooms,
    settings: s.settings,
    phase: s.phase,
    me: me && s.phase === 'lobby' ? { ...me, role: 'crew', tasks: [] } : me,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      alive: p.alive,
      isCaptain: p.isCaptain,
      ejected: p.ejected,
      hasVoted: !!s.meeting?.votes[p.id],
      inMeeting: !!s.meeting?.present.includes(p.id),
      // Wer über Bord ging, dessen Rolle haben alle gesehen.
      role: ended || p.ejected || (meMut && p.role === 'mutineer') ? p.role : undefined,
    })),
    meeting: s.meeting
      ? {
          reason: s.meeting.reason,
          calledBy: s.meeting.calledBy,
          stage: s.meeting.stage,
          gatherEndsAt: s.meeting.gatherEndsAt,
          voteEndsAt: s.meeting.voteEndsAt,
          myVote: s.meeting.votes[playerId] ?? null,
        }
      : null,
    lastResult: s.lastResult,
    leak: s.leak,
    leakReadyAt: s.nextLeakAllowedAt,
    storm: s.storm ? { endsAt: s.storm.endsAt, iAmSafe: s.storm.safe.includes(playerId) } : null,
    taskProgress: visibleTaskProgress(s),
    parrotFound: !!s.parrotFoundBy,
    winner: s.winner,
    winReason: s.winReason,
    serverNow: now,
  };
}

/** Wendet eine Client-Nachricht an. Gibt ggf. ein Scan-Ergebnis zurück. */
export function apply(
  s: GameState,
  playerId: string,
  msg: ClientMsg,
  now: number,
  rng: Rng,
): ScanOutcome | void {
  switch (msg.t) {
    case 'start':
      return start(s, playerId, now, rng);
    case 'settings':
      captain(s, playerId);
      if (s.phase !== 'lobby') throw new GameError('Einstellungen nur vor dem Start.');
      s.settings = clampSettings({ ...s.settings, ...msg.settings });
      dropUnknownRooms(s);
      return;
    case 'taskDone':
      return completeTask(s, playerId, msg.index, now, rng);
    case 'kill':
      return kill(s, playerId, now);
    case 'imDead':
      return markDead(s, playerId, now);
    case 'report':
      return callMeeting(s, playerId, 'body', now);
    case 'emergency':
      return callMeeting(s, playerId, 'emergency', now);
    case 'inMeeting':
      return arriveAtMeeting(s, playerId);
    case 'startVote':
      return startVote(s, playerId, now);
    case 'vote':
      return vote(s, playerId, msg.target, now);
    case 'leak':
      return startLeak(s, playerId, now);
    case 'scan':
      return scan(s, playerId, msg.code, now, rng);
    case 'captainSetAlive': {
      captain(s, playerId);
      const t = findPlayer(s, msg.playerId);
      if (msg.alive) {
        t.alive = true;
        t.ejected = false;
        t.lyingUntil = 0;
        log(s, now, `Kapitän: ${t.name} lebt doch.`);
      } else markDead(s, t.id, now);
      checkWin(s, now);
      return;
    }
    case 'captainKick': {
      captain(s, playerId);
      if (s.phase !== 'lobby') throw new GameError('Nur in der Lobby.');
      s.players = s.players.filter((p) => p.id !== msg.playerId || p.isCaptain);
      return;
    }
    case 'captainEnd':
      captain(s, playerId);
      if (s.phase === 'lobby' || s.phase === 'ended') throw new GameError('Das Spiel läuft nicht.');
      end(s, msg.winner, msg.winner === 'crew' ? 'Der Kapitän erklärt die Mannschaft zum Sieger.' : 'Der Kapitän erklärt die Meuterer zum Sieger.', now);
      return;
    case 'captainEndMeeting':
      captain(s, playerId);
      if (s.phase !== 'meeting') throw new GameError('Es läuft keine Besprechung.');
      finishMeeting(s, now);
      return;
    case 'hello':
    case 'ping':
      return;
  }
}
