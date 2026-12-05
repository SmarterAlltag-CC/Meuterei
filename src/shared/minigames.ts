// Die 16 Minispiele (siehe docs/MINISPIELE.md).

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
];

export const MINIGAME_IDS = MINIGAMES.map((m) => m.id);

export function minigameInfo(id: string): MinigameInfo {
  return MINIGAMES.find((m) => m.id === id) ?? MINIGAMES[0];
}
