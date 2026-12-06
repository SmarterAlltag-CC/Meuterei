// Welche Ereignisse ein Spieler hören und spüren soll.
// Rein: vergleicht die vorherige mit der neuen Sicht des Spielers.

import type { PlayerView } from './types';

export type FeedbackEvent =
  | 'leak' // Sabotage: Leck im Rumpf
  | 'leakFixed' // Leck rechtzeitig gestopft
  | 'storm' // Sturm, alle an Deck
  | 'meetingBody' // Leiche gefunden, Besprechung
  | 'meetingEmergency' // Notfall-Treffen
  | 'voteStart' // jemand hat „Abstimmen“ gedrückt
  | 'myDeath' // ich wurde gemeuchelt
  | 'ejected' // jemand geht über Bord
  | 'win'
  | 'lose';

/**
 * Darf das Ereignis einen Ton machen? Nur, wenn es alle an Bord gleichzeitig
 * hören dürfen. Ein Ton, den nur ein Handy spielt, verrät im Haus, wer gerade
 * etwas Geheimes erlebt (z. B. ein Opfer, das gemeuchelt wurde). Solche
 * Ereignisse bekommen höchstens ein kurzes, leises Vibrieren.
 */
export const AUDIBLE: Record<FeedbackEvent, boolean> = {
  leak: true, // alle sehen das Leck
  leakFixed: true, // alle sehen, dass es gestopft ist
  storm: true, // alle müssen an Deck
  meetingBody: true, // Besprechung für alle
  meetingEmergency: true,
  voteStart: true, // Abstimmung beginnt für alle gleichzeitig
  ejected: true, // Ergebnis der Abstimmung für alle
  win: true, // Spielende: Rollen sind ohnehin aufgedeckt
  lose: true,
  myDeath: false, // geheim: ein Ton würde die Leiche verraten
};

export const isAudible = (ev: FeedbackEvent) => AUDIBLE[ev];

/**
 * Ereignisse zwischen zwei Sichten. Beim ersten Zustand (prev = null, z. B. nach
 * Wiederbeitritt) gibt es keine Ereignisse, damit nichts doppelt losgeht.
 *
 * Fremde Tode lösen bewusst nichts aus: sonst wüsste das ganze Schiff sofort,
 * wann und wo gemeuchelt wurde. Tote werden erst in der Besprechung bekannt.
 */
export function feedbackEvents(prev: PlayerView | null, next: PlayerView): FeedbackEvent[] {
  if (!prev || prev.code !== next.code) return [];
  const out: FeedbackEvent[] = [];

  if (prev.phase !== 'ended' && next.phase === 'ended' && next.winner && next.me) {
    const won = (next.winner === 'crew') === (next.me.role === 'crew');
    return [won ? 'win' : 'lose'];
  }

  if (prev.phase !== 'meeting' && next.phase === 'meeting' && next.meeting) {
    out.push(next.meeting.reason === 'body' ? 'meetingBody' : 'meetingEmergency');
  }

  if (prev.meeting?.stage !== 'vote' && next.meeting?.stage === 'vote') out.push('voteStart');

  if (!prev.leak && next.leak) out.push('leak');
  else if (prev.leak && !next.leak && next.phase === 'playing') out.push('leakFixed');

  if (!prev.storm && next.storm) out.push('storm');

  if (prev.me?.alive && next.me && !next.me.alive && !next.me.ejected) out.push('myDeath');

  if (next.lastResult?.ejectedId && prev.lastResult?.until !== next.lastResult.until) out.push('ejected');

  return out;
}

/**
 * Welcher Alarm gerade dauerhaft wiederholt wird (oder null):
 * - Leck im Rumpf: bis es gestopft ist (oder das Spiel endet).
 * - Besprechung: solange der Alarm läuft, also bis alle „Bin im Meeting“
 *   gedrückt haben oder die Alarmzeit vorbei ist.
 */
export function loopingSound(v: PlayerView | null, now: number): FeedbackEvent | null {
  if (!v) return null;
  if (v.phase === 'playing' && v.leak) return 'leak';
  if (v.phase === 'meeting' && v.meeting?.stage === 'gather' && now < v.meeting.gatherEndsAt)
    return v.meeting.reason === 'body' ? 'meetingBody' : 'meetingEmergency';
  return null;
}
