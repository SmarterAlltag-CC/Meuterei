import { describe, expect, it } from 'vitest';
import * as G from './game';
import type { GameState, Room } from './types';

function seeded(seed = 1) {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

const rooms: Room[] = [
  { id: 'r1', name: 'Kombüse', code: 'AAAAAA' },
  { id: 'r2', name: 'Kajüte', code: 'BBBBBB' },
  { id: 'r3', name: 'Laderaum', code: 'CCCCCC' },
];

function setup(n = 5, settings = {}): GameState {
  const s = G.createGame({
    code: 'ABC123',
    captainKey: 'key',
    shipId: 's',
    shipName: 'Testschiff',
    rooms,
    parrotCode: 'PPPPPP',
    leakCodes: ['LEAK01', 'LEAK02'],
    settings,
  });
  G.join(s, 'p0', 'Kapitän', 'key');
  for (let i = 1; i < n; i++) G.join(s, `p${i}`, `Spieler ${i}`, undefined);
  return s;
}

const mutineer = (s: GameState) => s.players.find((p) => p.role === 'mutineer')!;
const crew = (s: GameState) => s.players.filter((p) => p.role === 'crew');

describe('Lobby', () => {
  it('erkennt den Kapitän am Schlüssel', () => {
    const s = setup(3);
    expect(s.players[0].isCaptain).toBe(true);
    expect(s.players[1].isCaptain).toBe(false);
  });

  it('lehnt doppelte Namen ab', () => {
    const s = setup(2);
    expect(() => G.join(s, 'x', 'spieler 1', undefined)).toThrow(G.GameError);
  });

  it('lässt bekannte Spieler wieder rein', () => {
    const s = setup(3);
    G.start(s, 'p0', 0, seeded());
    expect(G.join(s, 'p1', 'egal', undefined).id).toBe('p1');
    expect(() => G.join(s, 'neu', 'Neu', undefined)).toThrow();
  });

  it('nur der Kapitän startet, ab 3 Spielern', () => {
    const s = setup(2);
    expect(() => G.start(s, 'p0', 0, seeded())).toThrow(/mindestens 3/);
    G.join(s, 'p2', 'Drei', undefined);
    expect(() => G.start(s, 'p1', 0, seeded())).toThrow(/Kapitän/);
    G.start(s, 'p0', 0, seeded());
    expect(s.phase).toBe('playing');
  });
});

describe('Start', () => {
  it('verteilt Rollen und Aufgaben', () => {
    const s = setup(6, { mutineers: 2, tasksPerPlayer: 4 });
    G.start(s, 'p0', 0, seeded());
    expect(s.players.filter((p) => p.role === 'mutineer')).toHaveLength(2);
    // Gemeinsamer Pool: Aufgaben pro Spieler × Mannschaft, jeder hat eine aktuelle.
    expect(s.taskPool).toHaveLength(16);
    for (const p of s.players) expect(p.tasks).toHaveLength(1);
  });

  it('begrenzt Meuterer auf eine Minderheit', () => {
    const s = setup(3, { mutineers: 3 });
    G.start(s, 'p0', 0, seeded());
    expect(s.players.filter((p) => p.role === 'mutineer')).toHaveLength(1);
  });
});

describe('Sicht', () => {
  it('verrät Crew-Mitgliedern keine Rollen', () => {
    const s = setup(5);
    G.start(s, 'p0', 0, seeded());
    const c = crew(s)[0];
    const v = G.viewFor(s, c.id, 0);
    expect(v.players.every((p) => p.role === undefined)).toBe(true);
  });

  it('Meuterer kennen ihre Mit-Meuterer', () => {
    const s = setup(7, { mutineers: 2 });
    G.start(s, 'p0', 0, seeded());
    const m = mutineer(s);
    const v = G.viewFor(s, m.id, 0);
    expect(v.players.filter((p) => p.role === 'mutineer')).toHaveLength(2);
    expect(v.players.filter((p) => p.role === 'crew')).toHaveLength(0);
  });
});

describe('Crew-Fortschrittsbalken', () => {
  it('alle sehen sofort den echten Fortschritt (Standard)', () => {
    const s = setup(5, { tasksPerPlayer: 2 });
    G.start(s, 'p0', 0, seeded());
    const c = crew(s)[0];
    G.completeTask(s, c.id, 0, 1, seeded());
    for (const p of s.players) {
      expect(G.viewFor(s, p.id, 1).taskProgress).toEqual({ done: 1, total: 8, live: true });
    }
  });

  it('Tarn-Aufgaben der Meuterer zählen nicht', () => {
    const s = setup(5, { tasksPerPlayer: 2 });
    G.start(s, 'p0', 0, seeded());
    G.completeTask(s, mutineer(s).id, 0, 1, seeded());
    expect(G.viewFor(s, 'p0', 1).taskProgress?.done).toBe(0);
  });

  it('nur in Besprechungen: zeigt den Stand der letzten Besprechung', () => {
    const s = setup(5, { tasksPerPlayer: 2, taskBar: 'meetings' });
    G.start(s, 'p0', 0, seeded());
    const [a, b] = crew(s);
    G.completeTask(s, a.id, 0, 1, seeded());
    expect(G.viewFor(s, b.id, 1).taskProgress).toEqual({ done: 0, total: 8, live: false });
    G.callMeeting(s, b.id, 'emergency', 2);
    expect(G.viewFor(s, b.id, 2).taskProgress).toEqual({ done: 1, total: 8, live: false });
  });

  it('nie: kein Balken, nach Spielende der echte Stand', () => {
    const s = setup(3, { taskBar: 'never' });
    G.start(s, 'p0', 0, seeded());
    expect(G.viewFor(s, 'p0', 0).taskProgress).toBeNull();
    G.markDead(s, crew(s)[0].id, 1);
    expect(s.phase).toBe('ended');
    expect(G.viewFor(s, 'p0', 1).taskProgress?.live).toBe(true);
  });

  it('unbekannte Einstellung fällt auf immer zurück', () => {
    const s = setup(3, { taskBar: 'quatsch' as never });
    expect(s.settings.taskBar).toBe('always');
  });
});

describe('Tod und Sieg', () => {
  it('Meuterer gewinnen bei Gleichstand der Lebenden', () => {
    const s = setup(4);
    G.start(s, 'p0', 0, seeded());
    const [a, b] = crew(s);
    G.markDead(s, a.id, 1);
    expect(s.phase).toBe('playing');
    G.markDead(s, b.id, 2);
    expect(s.phase).toBe('ended');
    expect(s.winner).toBe('mutineers');
  });

  it('Kapitän kann einen Tod rückgängig machen', () => {
    const s = setup(5);
    G.start(s, 'p0', 0, seeded());
    const c = crew(s)[1];
    G.markDead(s, c.id, 1);
    G.apply(s, 'p0', { t: 'captainSetAlive', playerId: c.id, alive: true }, 2, seeded());
    expect(c.alive).toBe(true);
  });

  it('Mannschaft gewinnt mit allen Aufgaben (auch von Geistern) plus Papagei', () => {
    const s = setup(4, { tasksPerPlayer: 2 });
    G.start(s, 'p0', 0, seeded());
    const cs = crew(s);
    G.markDead(s, cs[0].id, 1);
    G.callMeeting(s, cs[1].id, 'body', 1);
    G.finishMeeting(s, 1);
    // Theoretisch schafft ein einziger Spieler (hier ein Geist) alle Aufgaben.
    for (let n = 0; n < 6; n++) G.completeTask(s, cs[0].id, G.currentTaskIndex(cs[0]), 70_000, seeded());
    expect(G.taskProgress(s)).toEqual({ done: 6, total: 6 });
    expect(G.currentTaskIndex(cs[0])).toBe(-1);
    expect(s.phase).toBe('playing');
    G.scan(s, cs[1].id, G.QR_PARROT + 'PPPPPP', 4, seeded());
    expect(s.winner).toBe('crew');
  });

  it('Aufgaben müssen der Reihe nach erledigt werden', () => {
    const s = setup(4);
    G.start(s, 'p0', 0, seeded());
    expect(() => G.completeTask(s, crew(s)[0].id, 1, 1, seeded())).toThrow();
  });
});

describe('Meuterer ab Spielbeginn', () => {
  it('können sofort meucheln und Lecks schlagen, danach läuft die Abklingzeit', () => {
    const s = setup(5, { killCooldown: 60, leakCooldown: 120 });
    G.start(s, 'p0', 0, seeded());
    const m = mutineer(s);
    G.kill(s, m.id, 0);
    expect(() => G.kill(s, m.id, 59_999)).toThrow(/Entermesser/);
    G.startLeak(s, m.id, 0);
    expect(s.nextLeakAllowedAt).toBe(120_000);
  });
});

describe('Besprechung', () => {
  function meeting(n = 5) {
    const s = setup(n, { gatherSeconds: 30, voteSeconds: 15 });
    G.start(s, 'p0', 0, seeded());
    G.callMeeting(s, crew(s)[0].id, 'emergency', 1000);
    return s;
  }
  /** Alle kommen an, dann drückt jemand „Abstimmen“. */
  function voting(n = 5, at = 5000) {
    const s = meeting(n);
    for (const p of s.players) G.arriveAtMeeting(s, p.id);
    G.startVote(s, crew(s)[1].id, at);
    return s;
  }

  it('beginnt mit dem Alarm, der Einberufer ist schon da', () => {
    const s = meeting();
    expect(s.meeting?.stage).toBe('gather');
    expect(s.meeting?.gatherEndsAt).toBe(31_000);
    expect(s.meeting?.present).toEqual([crew(s)[0].id]);
  });

  it('der Alarm endet nach der eingestellten Zeit', () => {
    const s = meeting();
    expect(G.nextDeadline(s)).toBe(31_000);
    G.tick(s, 30_999, seeded());
    expect(s.meeting?.stage).toBe('gather');
    G.tick(s, 31_000, seeded());
    expect(s.meeting?.stage).toBe('discuss');
    // Diskussion hat keinen Timer.
    expect(G.nextDeadline(s)).not.toBe(31_000);
  });

  it('der Alarm endet vorzeitig, wenn alle Lebenden „Bin im Meeting“ drücken', () => {
    const s = meeting();
    const dead = crew(s)[2];
    G.markDead(s, dead.id, 2000);
    for (const p of s.players.filter((p) => p.alive)) {
      expect(s.meeting?.stage).toBe('gather');
      G.arriveAtMeeting(s, p.id);
    }
    expect(s.meeting?.stage).toBe('discuss');
  });

  it('die Übersicht zeigt, wer im Schiffsbauch ist', () => {
    const s = meeting();
    G.arriveAtMeeting(s, 'p0');
    const v = G.viewFor(s, 'p0', 2000);
    expect(v.players.find((p) => p.id === 'p0')?.inMeeting).toBe(true);
    expect(v.meeting?.stage).toBe('gather');
  });

  it('abstimmen erst, wenn jemand „Abstimmen“ drückt', () => {
    const s = meeting();
    expect(() => G.vote(s, 'p1', 'skip', 5000)).toThrow(/noch nicht/);
    expect(() => G.startVote(s, 'p1', 5000)).toThrow(/Wartet/);
    for (const p of s.players) G.arriveAtMeeting(s, p.id);
    G.startVote(s, 'p1', 5000);
    expect(s.meeting?.stage).toBe('vote');
    expect(s.meeting?.voteEndsAt).toBe(20_000);
  });

  it('Geister können die Abstimmung nicht eröffnen', () => {
    const s = meeting();
    const c = crew(s)[1];
    G.markDead(s, c.id, 2000);
    G.tick(s, 31_000, seeded());
    expect(() => G.startVote(s, c.id, 32_000)).toThrow(/Geister/);
  });

  it('absolute Mehrheit wirft über Bord, Ende sobald alle gewählt haben', () => {
    const s = voting();
    const m = mutineer(s);
    for (const p of s.players) G.vote(s, p.id, p.id === m.id ? 'skip' : m.id, 6000);
    expect(m.alive).toBe(false);
    expect(m.ejected).toBe(true);
    expect(s.lastResult?.ejectedRole).toBe('mutineer');
    expect(s.winner).toBe('crew');
  });

  it('einfache Mehrheit reicht nicht: Enthaltungen zählen dagegen', () => {
    const s = voting(5);
    const [a, b] = crew(s);
    // 2 für a, 1 für b, 2 enthalten sich: 2 von 5 ist keine absolute Mehrheit.
    G.vote(s, 'p0', a.id, 6000);
    G.vote(s, 'p1', a.id, 6000);
    G.vote(s, 'p2', b.id, 6000);
    G.vote(s, 'p3', 'skip', 6000);
    G.vote(s, 'p4', 'skip', 6000);
    expect(s.lastResult?.ejectedId).toBeNull();
    expect(s.phase).toBe('playing');
  });

  it('wer bis zum Ende des Timers nicht abstimmt, enthält sich', () => {
    const s = voting(5, 5000);
    const a = crew(s)[0];
    G.vote(s, 'p0', a.id, 6000);
    G.vote(s, 'p1', a.id, 6000);
    expect(G.nextDeadline(s)).toBe(20_000);
    G.tick(s, 20_000, seeded());
    expect(s.lastResult?.ejectedId).toBeNull();
    expect(s.lastResult?.tally.skip).toBe(3);
  });

  it('3 von 5 Stimmen sind eine absolute Mehrheit, auch nach Ablauf des Timers', () => {
    const s = voting(5, 5000);
    const a = crew(s)[0];
    for (const id of ['p0', 'p1', 'p2']) G.vote(s, id, a.id, 6000);
    G.tick(s, 20_000, seeded());
    expect(s.lastResult?.ejectedId).toBe(a.id);
    expect(s.lastResult?.ejectedRole).toBe('crew');
  });

  it('Notfall-Besprechungen sind begrenzt', () => {
    const s = meeting();
    G.finishMeeting(s, 50_000);
    expect(() => G.callMeeting(s, crew(s)[0].id, 'emergency', 60_000)).toThrow(/keine Notfall/);
  });

  it('Geister stimmen nicht ab', () => {
    const s = voting();
    const c = crew(s)[1];
    G.markDead(s, c.id, 6000);
    expect(() => G.vote(s, c.id, 'skip', 7000)).toThrow(/Geister/);
  });
});

describe('Geister-Modus', () => {
  function withGhost() {
    const s = setup(6, { mutineers: 2 });
    G.start(s, 'p0', 0, seeded());
    const ghost = crew(s)[0];
    G.markDead(s, ghost.id, 1000);
    return { s, ghost };
  }
  const roomOf = (p: { tasks: { roomId: string }[] }) => rooms.find((r) => r.id === p.tasks[0].roomId)!;

  it('wer sich tot meldet, liegt als Leiche und kann nichts tun', () => {
    const { s, ghost } = withGhost();
    expect(G.isLyingDown(ghost, 2000)).toBe(true);
    expect(G.scan(s, ghost.id, G.QR_ROOM + roomOf(ghost).code, 2000, seeded()).ok).toBe(false);
    expect(() => G.completeTask(s, ghost.id, 0, 2000, seeded())).toThrow(/Leiche/);
  });

  it('nach der eingestellten Liegezeit spukt der Geist und erledigt Aufgaben', () => {
    const { s, ghost } = withGhost(); // tot bei 1 s, Liegezeit 60 s
    expect(G.isLyingDown(ghost, 60_999)).toBe(true);
    expect(G.isLyingDown(ghost, 61_000)).toBe(false);
    const out = G.scan(s, ghost.id, G.QR_ROOM + roomOf(ghost).code, 61_000, seeded());
    expect(out.ok).toBe(true);
    expect(out.taskIndex).toBe(0);
    G.completeTask(s, ghost.id, 0, 62_000, seeded());
    expect(ghost.tasks[0].done).toBe(true);
  });

  it('die Liegezeit ist einstellbar', () => {
    const s = setup(5, { ghostLieSeconds: 10 });
    G.start(s, 'p0', 0, seeded());
    const c = crew(s)[0];
    G.markDead(s, c.id, 1000);
    expect(G.isLyingDown(c, 10_999)).toBe(true);
    expect(G.isLyingDown(c, 11_000)).toBe(false);
  });

  it('beginnt vorher eine Besprechung, ist die Liegezeit vorbei', () => {
    const { s, ghost } = withGhost();
    G.callMeeting(s, crew(s)[1].id, 'body', 2000);
    expect(G.isLyingDown(ghost, 2000)).toBe(false);
  });

  it('während einer liegt, können Meuterer weiter zuschlagen', () => {
    const s = setup(8, { mutineers: 1, killCooldown: 10 });
    G.start(s, 'p0', 0, seeded());
    const m = mutineer(s);
    const [a, b] = crew(s);
    G.kill(s, m.id, 10_000);
    G.markDead(s, a.id, 10_000);
    G.kill(s, m.id, 20_000);
    G.markDead(s, b.id, 20_000);
    expect(G.isLyingDown(a, 20_000) && G.isLyingDown(b, 20_000)).toBe(true);
  });

  it('Geister stimmen nicht ab und rufen keine Besprechung', () => {
    const { s, ghost } = withGhost();
    expect(() => G.callMeeting(s, ghost.id, 'emergency', 2000)).toThrow(/Geister/);
    G.callMeeting(s, crew(s)[1].id, 'body', 2000);
    G.tick(s, 40_000, seeded());
    G.startVote(s, crew(s)[1].id, 40_000);
    expect(() => G.vote(s, ghost.id, 'skip', 41_000)).toThrow(/Geister/);
  });

  it('über Bord Gewählte spuken sofort', () => {
    const s = setup(5);
    G.start(s, 'p0', 0, seeded());
    const c = crew(s)[0];
    G.callMeeting(s, crew(s)[1].id, 'emergency', 1000);
    for (const p of s.players) G.arriveAtMeeting(s, p.id);
    G.startVote(s, c.id, 1000);
    for (const p of s.players) G.vote(s, p.id, c.id, 1000);
    expect(c.ejected).toBe(true);
    expect(G.isLyingDown(c, 1000)).toBe(false);
  });

  it('Geister-Meuterer meucheln nicht mehr, schlagen aber Lecks', () => {
    const s = setup(6, { mutineers: 2, killCooldown: 0, leakCooldown: 30 });
    G.start(s, 'p0', 0, seeded());
    const m = mutineer(s);
    G.markDead(s, m.id, 1000);
    expect(() => G.startLeak(s, m.id, 60_000)).toThrow(/Leiche/);
    expect(() => G.kill(s, m.id, 62_000)).toThrow();
    G.startLeak(s, m.id, 62_000);
    expect(s.leak).not.toBeNull();
  });

  it('Geister stopfen keine Lecks', () => {
    const s = setup(6, { mutineers: 2, leakCooldown: 30 });
    G.start(s, 'p0', 0, seeded());
    const ghost = crew(s)[0];
    G.markDead(s, ghost.id, 1000);
    G.callMeeting(s, crew(s)[1].id, 'body', 2000);
    G.finishMeeting(s, 3000);
    G.startLeak(s, mutineer(s).id, 40_000);
    expect(G.scan(s, ghost.id, G.QR_LEAK + 'LEAK01', 41_000, seeded()).message).toMatch(/Geister/);
  });

  it('Kapitän holt einen Toten zurück, der dann nicht mehr liegt', () => {
    const { s, ghost } = withGhost();
    G.apply(s, 'p0', { t: 'captainSetAlive', playerId: ghost.id, alive: true }, 2000, seeded());
    expect(ghost.alive).toBe(true);
    expect(G.isLyingDown(ghost, 2000)).toBe(false);
  });
});

describe('Scannen', () => {
  it('startet die aktuelle Aufgabe im richtigen Raum', () => {
    const s = setup(4);
    G.start(s, 'p0', 0, seeded());
    const c = crew(s)[0];
    const room = rooms.find((r) => r.id === c.tasks[0].roomId)!;
    const out = G.scan(s, c.id, G.QR_ROOM + room.code, 1, seeded());
    expect(out.ok).toBe(true);
    expect(out.taskIndex).toBe(0);
  });

  it('Leck: beide Stellen müssen gestopft werden, sonst gewinnen Meuterer', () => {
    const s = setup(4, { leakCooldown: 30 });
    G.start(s, 'p0', 0, seeded());
    const m = mutineer(s);
    const c = crew(s)[0];
    // Direkt nach dem Start geht ein Leck, danach läuft die Abklingzeit.
    G.startLeak(s, m.id, 1000);
    G.scan(s, c.id, G.QR_LEAK + 'LEAK01', 2000, seeded());
    expect(s.leak?.fixed).toEqual([true, false]);
    G.scan(s, c.id, G.QR_LEAK + 'LEAK02', 3000, seeded());
    expect(s.leak).toBeNull();
    expect(() => G.startLeak(s, m.id, 30_999)).toThrow(/noch nicht/);
    G.startLeak(s, m.id, 70_000);
    G.scan(s, c.id, G.QR_LEAK + 'LEAK01', 71_000, seeded());
    G.tick(s, 70_000 + 46_000, seeded());
    expect(s.winner).toBe('mutineers');
  });

  it('Sturm spült alle weg, die keinen Raum scannen', () => {
    const s = setup(6, { stormCountdown: 60 });
    G.start(s, 'p0', 0, seeded());
    const t = s.nextStormAt;
    G.tick(s, t, seeded());
    expect(s.storm).not.toBeNull();
    for (const p of s.players.slice(0, 5)) G.scan(s, p.id, G.QR_ROOM + 'AAAAAA', t + 1000, seeded());
    G.tick(s, t + 61_000, seeded());
    expect(s.players[5].alive).toBe(false);
    expect(s.players[0].alive).toBe(true);
  });

  it('Papagei kann nur einmal gefunden werden', () => {
    const s = setup(6);
    G.start(s, 'p0', 0, seeded());
    expect(G.scan(s, 'p1', G.QR_PARROT + 'PPPPPP', 1, seeded()).ok).toBe(true);
    expect(G.scan(s, 'p2', G.QR_PARROT + 'PPPPPP', 2, seeded()).ok).toBe(false);
    expect(G.viewFor(s, 'p3', 2).parrotFound).toBe(true);
  });

  it('Ankerwinde: ein anderer Spieler scannt den Hilfe-Code', () => {
    const s = setup(4);
    G.start(s, 'p0', 0, seeded());
    const [a, b] = crew(s);
    a.tasks[0].minigame = 'winch';
    expect(G.scan(s, b.id, G.QR_HELP + a.id, 1, seeded()).ok).toBe(true);
    expect(a.tasks[0].done).toBe(true);
  });
});

describe('Gemeinsamer Aufgaben-Pool', () => {
  it('jeder bekommt nach einer Aufgabe die nächste, bis der Pool leer ist', () => {
    const s = setup(4, { tasksPerPlayer: 2 });
    G.start(s, 'p0', 0, seeded());
    const [a] = crew(s);
    G.completeTask(s, a.id, 0, 1, seeded());
    expect(a.tasks).toHaveLength(2);
    expect(a.tasks[1].done).toBe(false);
    expect(a.tasks[1].pool).not.toBe(a.tasks[0].pool);
  });

  it('gibt möglichst Aufgaben, die gerade kein anderer hat', () => {
    const s = setup(6, { tasksPerPlayer: 3 });
    G.start(s, 'p0', 0, seeded());
    const held = s.players.filter((p) => p.role === 'crew').map((p) => p.tasks[0].pool);
    expect(new Set(held).size).toBe(held.length);
  });

  it('dieselbe Aufgabe bei zwei Spielern: wer zuerst fertig ist, zählt', () => {
    const s = setup(5, { tasksPerPlayer: 1 });
    G.start(s, 'p0', 0, seeded());
    const [a, b] = crew(s);
    b.tasks[0] = { ...a.tasks[0] };
    G.completeTask(s, a.id, 0, 1, seeded());
    expect(b.tasks[0].taken).toBe(true);
    expect(() => G.completeTask(s, b.id, 0, 2, seeded())).toThrow(/jemand anderes/);
    expect(G.currentTaskIndex(b)).toBe(1);
    expect(G.taskProgress(s).done).toBe(1);
  });

  it('Meuterer bekommen Tarn-Aufgaben, die gleich aussehen, aber nicht zählen', () => {
    const s = setup(5, { tasksPerPlayer: 2 });
    G.start(s, 'p0', 0, seeded());
    const m = mutineer(s);
    expect(m.tasks[0].pool).toBeUndefined();
    for (let n = 0; n < 5; n++) G.completeTask(s, m.id, G.currentTaskIndex(m), 1, seeded());
    expect(m.tasks.filter((t) => t.done)).toHaveLength(5);
    expect(G.currentTaskIndex(m)).toBeGreaterThan(-1);
    expect(G.taskProgress(s).done).toBe(0);
  });

  it('ist der Pool leer, hat auch der Meuterer nichts mehr zu tun', () => {
    const s = setup(4, { tasksPerPlayer: 1 });
    G.start(s, 'p0', 0, seeded());
    const a = crew(s)[0];
    for (let n = 0; n < 3; n++) G.completeTask(s, a.id, G.currentTaskIndex(a), 1, seeded());
    expect(G.currentTaskIndex(mutineer(s))).toBe(-1);
  });
});

describe('Sturm mit sicheren Räumen', () => {
  function storm(safe: string[]) {
    const s = setup(5, { stormSafeRooms: safe });
    G.start(s, 'p0', 0, seeded());
    const t = s.nextStormAt;
    G.tick(s, t, seeded());
    return { s, t };
  }

  it('nur die sicheren Räume schützen', () => {
    const { s, t } = storm(['r2', 'r3']);
    const out = G.scan(s, 'p1', G.QR_ROOM + 'AAAAAA', t + 1000, seeded());
    expect(out.ok).toBe(false);
    expect(out.message).toMatch(/Kajüte, Laderaum/);
    expect(s.storm?.safe).not.toContain('p1');
    expect(G.scan(s, 'p1', G.QR_ROOM + 'BBBBBB', t + 2000, seeded()).message).toMatch(/Sicherheit/);
    expect(s.storm?.safe).toContain('p1');
  });

  it('wer nicht in Sicherheit ist, stirbt, die anderen spielen weiter', () => {
    const { s, t } = storm(['r2']);
    for (const p of s.players.slice(0, 4)) G.scan(s, p.id, G.QR_ROOM + 'BBBBBB', t + 1000, seeded());
    G.tick(s, t + 61_000, seeded());
    expect(s.players[4].alive).toBe(false);
    expect(s.players.slice(0, 4).every((p) => p.alive)).toBe(true);
  });

  it('unbekannte Räume werden aus der Liste entfernt', () => {
    const s = setup(3, { stormSafeRooms: ['r1', 'gibtsnicht'] });
    expect(s.settings.stormSafeRooms).toEqual(['r1']);
    G.apply(s, 'p0', { t: 'settings', settings: { stormSafeRooms: ['r9', 'r3'] } }, 0, seeded());
    expect(s.settings.stormSafeRooms).toEqual(['r3']);
  });
});

describe('Papagei-Suchgebiet', () => {
  it('nimmt Decks und Räume als Namen an', () => {
    const s = setup(3, { parrotArea: [' Oberdeck ', 'Kombüse', 'Kombüse', 7] as never });
    expect(s.settings.parrotArea).toEqual(['Oberdeck', 'Kombüse']);
    expect(G.viewFor(s, 'p1', 0).settings.parrotArea).toEqual(['Oberdeck', 'Kombüse']);
  });
});

describe('Über Bord', () => {
  it('alle sehen danach die Rolle des Über-Bord-Gegangenen', () => {
    const s = setup(5);
    G.start(s, 'p0', 0, seeded());
    const c = crew(s)[1];
    G.callMeeting(s, 'p0', 'emergency', 1);
    for (const p of s.players) G.arriveAtMeeting(s, p.id);
    G.startVote(s, 'p0', 2);
    for (const p of s.players) G.vote(s, p.id, c.id, 3);
    const v = G.viewFor(s, crew(s)[0].id, 4);
    expect(v.players.find((p) => p.id === c.id)?.role).toBe('crew');
    expect(v.players.filter((p) => p.role !== undefined)).toHaveLength(1);
  });
});
