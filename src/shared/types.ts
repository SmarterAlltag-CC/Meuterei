// Gemeinsame Typen für Server (Durable Object) und Client.

export type Role = 'crew' | 'mutineer';

export interface Room {
  id: string;
  name: string;
  /** Kurzcode, der im QR-Code steckt (6 Zeichen). */
  code: string;
  /** Name des Decks (der Etage), auf dem der Raum liegt. */
  deck?: string;
}

export interface Deck {
  id: string;
  name: string;
  rooms: Room[];
}

export interface Ship {
  id: string;
  name: string;
  decks: Deck[];
  /** Code für den versteckten Papagei. */
  parrotCode: string;
  /** Zwei Leck-Codes, die im Schiff verteilt hängen. */
  leakCodes: [string, string];
}

export interface GameSettings {
  tasksPerPlayer: number;
  mutineers: number;
  /** Sekunden zwischen zwei Morden eines Meuterers. */
  killCooldown: number;
  /** Sekunden, um ein Leck zu stopfen. */
  leakCountdown: number;
  /** Sekunden zwischen zwei Lecks. */
  leakCooldown: number;
  stormEnabled: boolean;
  /** Sekunden, um bei Sturm einen Raum-Code zu scannen. */
  stormCountdown: number;
  /** Sekunden Alarm „Leiche gefunden“, bis alle im Schiffsbauch sind. */
  gatherSeconds: number;
  /** Sekunden zum Abstimmen, nachdem jemand „Abstimmen“ gedrückt hat. */
  voteSeconds: number;
  /** Notfall-Besprechungen pro Spieler. */
  emergencyMeetings: number;
  /** Sekunden, die ein Toter liegen bleibt, bevor er als Geist weiterspielt. */
  ghostLieSeconds: number;
  /** Wann alle den Crew-Fortschrittsbalken sehen. */
  taskBar: TaskBarMode;
  /**
   * Wo der Papagei ungefähr versteckt ist: Namen von Decks (ganze Etage) oder
   * Räumen. Leer = irgendwo auf dem Schiff.
   */
  parrotArea: string[];
  /** IDs der Räume, die vor dem Sturm schützen. Leer = jeder Raum schützt. */
  stormSafeRooms: string[];
}

/** immer = sofort nach jeder Aufgabe, meetings = nur Stand der letzten Besprechung, never = gar nicht. */
export type TaskBarMode = 'always' | 'meetings' | 'never';
export const TASK_BAR_MODES: TaskBarMode[] = ['always', 'meetings', 'never'];

export interface TaskProgress {
  done: number;
  total: number;
}

export const DEFAULT_SETTINGS: GameSettings = {
  tasksPerPlayer: 3,
  mutineers: 1,
  killCooldown: 120,
  leakCountdown: 45,
  leakCooldown: 240,
  stormEnabled: true,
  stormCountdown: 60,
  gatherSeconds: 30,
  voteSeconds: 15,
  emergencyMeetings: 1,
  ghostLieSeconds: 60,
  taskBar: 'always',
  parrotArea: [],
  stormSafeRooms: [],
};

export interface Task {
  roomId: string;
  /** Welches Minispiel (Index in MINIGAMES). */
  minigame: string;
  done: boolean;
  /** Index im gemeinsamen Aufgaben-Pool. Fehlt bei Tarn-Aufgaben der Meuterer. */
  pool?: number;
  /** Ein anderer war schneller und hat diese Aufgabe schon erledigt. */
  taken?: boolean;
}

/** Eine Aufgabe aus dem gemeinsamen Pool der Mannschaft. */
export interface PoolTask {
  roomId: string;
  minigame: string;
  /** Wer sie erledigt hat, null = noch offen. */
  doneBy: string | null;
}

export interface Player {
  id: string;
  name: string;
  alive: boolean;
  role: Role;
  /**
   * Eigene Aufgaben: bisher erledigte und höchstens eine aktuelle (die erste
   * nicht erledigte). Nach jeder Aufgabe kommt die nächste aus dem Pool.
   */
  tasks: Task[];
  isCaptain: boolean;
  emergenciesLeft: number;
  /** Zeitpunkt (ms), ab dem ein Meuterer wieder meucheln kann. */
  killReadyAt: number;
  /** Über Bord gewählt (statt gemeuchelt). */
  ejected: boolean;
  /**
   * Bis zu diesem Zeitpunkt (ms) liegt ein Toter noch als Leiche und kann
   * weder scannen noch Aufgaben erledigen. 0 = liegt nicht (mehr).
   */
  lyingUntil?: number;
}

export type Phase = 'lobby' | 'playing' | 'meeting' | 'ended';

/**
 * Ablauf einer Besprechung:
 * gather  = Alarm, alle kommen in den Schiffsbauch („Bin im Meeting“),
 * discuss = Übersicht, in echt diskutieren, bis jemand „Abstimmen“ drückt,
 * vote    = kurzer Timer für die geheime Abstimmung.
 */
export type MeetingStage = 'gather' | 'discuss' | 'vote';

export interface Meeting {
  reason: 'body' | 'emergency';
  calledBy: string;
  stage: MeetingStage;
  /** Ende des Alarms (Stufe gather). */
  gatherEndsAt: number;
  /** Ende der Abstimmung, 0 solange noch nicht abgestimmt wird. */
  voteEndsAt: number;
  /** Wer „Bin im Meeting“ gedrückt hat. */
  present: string[];
  /** voterId -> targetId | 'skip' (Enthaltung) */
  votes: Record<string, string>;
}

export interface MeetingResult {
  ejectedId: string | null;
  ejectedRole: Role | null;
  /** targetId|'skip' -> Anzahl Stimmen (ohne Namen der Wähler). 'skip' = Enthaltung, auch wer nicht abgestimmt hat. */
  tally: Record<string, number>;
  until: number;
}

export interface Leak {
  endsAt: number;
  /** Welche der beiden Leck-Stellen schon gestopft sind. */
  fixed: [boolean, boolean];
}

export interface Storm {
  endsAt: number;
  safe: string[];
}

export type Winner = 'crew' | 'mutineers';

export interface GameState {
  code: string;
  captainKey: string;
  shipId: string;
  shipName: string;
  rooms: Room[];
  parrotCode: string;
  leakCodes: [string, string];
  settings: GameSettings;
  phase: Phase;
  players: Player[];
  /** Gemeinsame Aufgaben der Mannschaft (Aufgaben pro Spieler × Mannschaft). */
  taskPool?: PoolTask[];
  meeting: Meeting | null;
  lastResult: MeetingResult | null;
  leak: Leak | null;
  nextLeakAllowedAt: number;
  storm: Storm | null;
  nextStormAt: number;
  parrotFoundBy: string | null;
  /** Fortschritt zum Zeitpunkt der letzten Besprechung (für taskBar = meetings). */
  progressSnapshot?: TaskProgress;
  winner: Winner | null;
  winReason: string | null;
  log: { at: number; text: string }[];
}

// ---- Was ein einzelner Spieler sieht (keine fremden Rollen!) ----

export interface PublicPlayer {
  id: string;
  name: string;
  alive: boolean;
  isCaptain: boolean;
  ejected: boolean;
  hasVoted: boolean;
  /** Hat in der laufenden Besprechung „Bin im Meeting“ gedrückt. */
  inMeeting: boolean;
  /** Nur gesetzt für Mit-Meuterer oder nach Spielende. */
  role?: Role;
}

export interface PlayerView {
  code: string;
  shipName: string;
  rooms: Room[];
  settings: GameSettings;
  phase: Phase;
  me: Player | null;
  players: PublicPlayer[];
  meeting: (Omit<Meeting, 'votes' | 'present'> & { myVote: string | null }) | null;
  lastResult: MeetingResult | null;
  leak: Leak | null;
  leakReadyAt: number;
  storm: { endsAt: number; iAmSafe: boolean } | null;
  /** Für alle sichtbarer Crew-Fortschritt, null wenn ausgeblendet. live = false heisst Stand der letzten Besprechung. */
  taskProgress: (TaskProgress & { live: boolean }) | null;
  parrotFound: boolean;
  winner: Winner | null;
  winReason: string | null;
  serverNow: number;
}

// ---- Protokoll ----

export type ClientMsg =
  | { t: 'hello'; playerId: string; name: string; captainKey?: string }
  | { t: 'start' }
  | { t: 'settings'; settings: Partial<GameSettings> }
  | { t: 'taskDone'; index: number }
  | { t: 'kill' }
  | { t: 'imDead' }
  | { t: 'report' }
  | { t: 'emergency' }
  | { t: 'inMeeting' }
  | { t: 'startVote' }
  | { t: 'vote'; target: string }
  | { t: 'leak' }
  | { t: 'scan'; code: string }
  | { t: 'captainSetAlive'; playerId: string; alive: boolean }
  | { t: 'captainKick'; playerId: string }
  | { t: 'captainEnd'; winner: Winner }
  | { t: 'captainEndMeeting' }
  | { t: 'ping' };

export type ServerMsg =
  | { t: 'state'; view: PlayerView }
  | { t: 'error'; message: string }
  | { t: 'scanResult'; ok: boolean; message: string; taskIndex?: number }
  | { t: 'pong'; serverNow: number };
