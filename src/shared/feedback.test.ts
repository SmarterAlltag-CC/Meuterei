import { describe, expect, it } from 'vitest';
import { feedbackEvents, isAudible, loopingSound } from './feedback';
import { DEFAULT_SETTINGS, type Player, type PlayerView } from './types';

function me(p: Partial<Player> = {}): Player {
  return {
    id: 'a',
    name: 'Anna',
    alive: true,
    role: 'crew',
    tasks: [],
    isCaptain: false,
    emergenciesLeft: 1,
    killReadyAt: 0,
    ejected: false,
    ...p,
  };
}

function view(v: Partial<PlayerView> = {}): PlayerView {
  return {
    code: 'ABCD',
    shipName: 'Seeadler',
    rooms: [],
    settings: DEFAULT_SETTINGS,
    phase: 'playing',
    me: me(),
    players: [],
    meeting: null,
    lastResult: null,
    leak: null,
    leakReadyAt: 0,
    storm: null,
    taskProgress: { done: 0, total: 3, live: true },
    parrotFound: false,
    winner: null,
    winReason: null,
    serverNow: 0,
    ...v,
  };
}

const meeting = (reason: 'body' | 'emergency', stage: 'gather' | 'discuss' | 'vote' = 'gather') => ({ reason, calledBy: 'b', stage, gatherEndsAt: 30_000, voteEndsAt: 0, myVote: null });

describe('feedbackEvents', () => {
  it('meldet beim ersten Zustand nichts', () => {
    expect(feedbackEvents(null, view({ leak: { endsAt: 1, fixed: [false, false] } }))).toEqual([]);
  });

  it('meldet nichts, wenn sich nichts ändert', () => {
    expect(feedbackEvents(view(), view())).toEqual([]);
  });

  it('erkennt Leck und gestopftes Leck', () => {
    const leak = view({ leak: { endsAt: 1, fixed: [false, false] } });
    expect(feedbackEvents(view(), leak)).toEqual(['leak']);
    expect(feedbackEvents(leak, view())).toEqual(['leakFixed']);
  });

  it('erkennt Sturm', () => {
    expect(feedbackEvents(view(), view({ storm: { endsAt: 1, iAmSafe: false } }))).toEqual(['storm']);
  });

  it('unterscheidet Leichenfund und Notfall-Treffen', () => {
    expect(feedbackEvents(view(), view({ phase: 'meeting', meeting: meeting('body') }))).toEqual(['meetingBody']);
    expect(feedbackEvents(view(), view({ phase: 'meeting', meeting: meeting('emergency') }))).toEqual(['meetingEmergency']);
  });

  it('Hinweiston, wenn die Abstimmung beginnt', () => {
    const discuss = view({ phase: 'meeting', meeting: { ...meeting('body'), stage: 'discuss' } });
    const vote = view({ phase: 'meeting', meeting: { ...meeting('body'), stage: 'vote', voteEndsAt: 9 } });
    expect(feedbackEvents(discuss, vote)).toEqual(['voteStart']);
    expect(feedbackEvents(vote, vote)).toEqual([]);
    expect(isAudible('voteStart')).toBe(true);
  });

  it('Besprechung beendet das Leck ohne „gestopft“', () => {
    const leak = view({ leak: { endsAt: 1, fixed: [true, false] } });
    expect(feedbackEvents(leak, view({ phase: 'meeting', meeting: meeting('body') }))).toEqual(['meetingBody']);
  });

  it('meldet den eigenen Tod, aber nicht fremde Tode', () => {
    expect(feedbackEvents(view(), view({ me: me({ alive: false }) }))).toEqual(['myDeath']);
    const others = (alive: boolean) => [{ id: 'b', name: 'Ben', alive, isCaptain: false, ejected: false, hasVoted: false, inMeeting: false }];
    expect(feedbackEvents(view({ players: others(true) }), view({ players: others(false) }))).toEqual([]);
  });

  it('über Bord gehen zählt nicht als Meucheln', () => {
    const result = { ejectedId: 'a', ejectedRole: 'crew' as const, tally: { a: 2 }, until: 5 };
    expect(feedbackEvents(view({ phase: 'meeting', meeting: meeting('body') }), view({ me: me({ alive: false, ejected: true }), lastResult: result }))).toEqual(['ejected']);
  });

  it('meldet das Über-Bord-Gehen nur einmal und nicht bei Unentschieden', () => {
    const result = { ejectedId: 'b', ejectedRole: 'mutineer' as const, tally: { b: 2 }, until: 5 };
    expect(feedbackEvents(view(), view({ lastResult: result }))).toEqual(['ejected']);
    expect(feedbackEvents(view({ lastResult: result }), view({ lastResult: result }))).toEqual([]);
    const none = { ejectedId: null, ejectedRole: null, tally: { skip: 3 }, until: 9 };
    expect(feedbackEvents(view(), view({ lastResult: none }))).toEqual([]);
  });

  it('Sieg und Niederlage aus eigener Sicht', () => {
    const end = (winner: 'crew' | 'mutineers', role: 'crew' | 'mutineer') =>
      feedbackEvents(view({ me: me({ role }) }), view({ phase: 'ended', winner, me: me({ role }) }));
    expect(end('crew', 'crew')).toEqual(['win']);
    expect(end('crew', 'mutineer')).toEqual(['lose']);
    expect(end('mutineers', 'mutineer')).toEqual(['win']);
    expect(end('mutineers', 'crew')).toEqual(['lose']);
  });

  it('anderes Spiel: keine Ereignisse', () => {
    expect(feedbackEvents(view({ code: 'XXXX' }), view({ storm: { endsAt: 1, iAmSafe: false } }))).toEqual([]);
  });

  it('der eigene Tod macht keinen Ton', () => {
    expect(isAudible('myDeath')).toBe(false);
  });

  it('hörbare Ereignisse sind auf allen Handys gleich', () => {
    // Dieselben Spielwechsel aus Sicht verschiedener Spieler: Crew, Meuterer,
    // Geist und ein Opfer, das gerade stirbt. Hörbar darf nur sein, was alle hören.
    const players: Array<[Partial<Player>, Partial<Player>]> = [
      [{}, {}],
      [{ role: 'mutineer' }, { role: 'mutineer' }],
      [{ alive: false }, { alive: false }],
      [{}, { alive: false }],
    ];
    const changes: Array<[Partial<PlayerView>, Partial<PlayerView>]> = [
      [{}, {}],
      [{}, { leak: { endsAt: 1, fixed: [false, false] } }],
      [{ leak: { endsAt: 1, fixed: [true, false] } }, {}],
      [{}, { storm: { endsAt: 1, iAmSafe: false } }],
      [{}, { phase: 'meeting', meeting: meeting('body') }],
      [{}, { phase: 'meeting', meeting: meeting('emergency') }],
    ];
    for (const [before, after] of changes) {
      const heard = players.map(([a, b]) =>
        feedbackEvents(view({ ...before, me: me(a) }), view({ ...after, me: me(b) })).filter(isAudible),
      );
      for (const h of heard) expect(h).toEqual(heard[0]);
    }
  });
});

describe('loopingSound', () => {
  it('das Leck klingt dauerhaft, bis es gestopft ist', () => {
    expect(loopingSound(view({ leak: { endsAt: 1, fixed: [true, false] } }), 0)).toBe('leak');
    expect(loopingSound(view(), 0)).toBeNull();
  });

  it('der Besprechungs-Alarm klingt nur während der Alarmzeit', () => {
    const v = view({ phase: 'meeting', meeting: meeting('body') });
    expect(loopingSound(v, 29_999)).toBe('meetingBody');
    expect(loopingSound(v, 30_000)).toBeNull();
    expect(loopingSound(view({ phase: 'meeting', meeting: meeting('emergency') }), 0)).toBe('meetingEmergency');
  });

  it('sind alle im Schiffsbauch, ist der Alarm still', () => {
    expect(loopingSound(view({ phase: 'meeting', meeting: meeting('body', 'discuss') }), 0)).toBeNull();
  });

  it('nach Spielende klingt nichts mehr', () => {
    expect(loopingSound(view({ phase: 'ended', leak: { endsAt: 1, fixed: [false, false] } }), 0)).toBeNull();
  });
});
