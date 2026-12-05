// Welche Ereignisse ein Spieler hören und spüren soll.
// Rein: vergleicht die vorherige mit der neuen Sicht des Spielers.

import type { PlayerView } from './types';

export type FeedbackEvent =
  | 'leak' // Sabotage: Leck im Rumpf
  | 'leakFixed' // Leck rechtzeitig gestopft
  | 'storm' // Sturm, alle an Deck
  | 'meetingBody' // Leiche gefunden, Besprechung
  | 'meetingEmergency' // Notfall-Treffen
  | 'myDeath' // ich wurde gemeuchelt
  | 'ejected' // jemand geht über Bord
  | 'win'
  | 'lose';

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

  if (!prev.leak && next.leak) out.push('leak');
  else if (prev.leak && !next.leak && next.phase === 'playing') out.push('leakFixed');

  if (!prev.storm && next.storm) out.push('storm');

  if (prev.me?.alive && next.me && !next.me.alive && !next.me.ejected) out.push('myDeath');

  if (next.lastResult?.ejectedId && prev.lastResult?.until !== next.lastResult.until) out.push('ejected');

  return out;
}
