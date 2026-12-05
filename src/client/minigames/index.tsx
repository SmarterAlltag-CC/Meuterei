import type { FunctionComponent } from 'preact';
import type { Room } from '../../shared/types';
import { minigameInfo } from '../../shared/minigames';
import { TopBar } from '../ui';

export interface MinigameProps {
  onDone: () => void;
  rooms: Room[];
  /** Ankerwinde: Code, den ein anderer Spieler scannen muss. */
  helpCode: string;
  /** Vom Server bestätigt erledigt (für Ankerwinde). */
  done: boolean;
}

/** Platzhalter, bis ein Minispiel gebaut ist: 10x tippen. */
function Placeholder({ onDone }: MinigameProps) {
  let n = 0;
  return (
    <button class="big" onClick={(e) => {
      n++;
      (e.target as HTMLButtonElement).textContent = `Tippen (${n}/10)`;
      if (n >= 10) onDone();
    }}>
      Tippen (0/10)
    </button>
  );
}

const REGISTRY: Record<string, FunctionComponent<MinigameProps>> = {};

export function registerMinigame(id: string, c: FunctionComponent<MinigameProps>) {
  REGISTRY[id] = c;
}

export function MinigameHost(props: MinigameProps & { id: string; onCancel: () => void }) {
  const info = minigameInfo(props.id);
  const Game = REGISTRY[props.id] ?? Placeholder;
  return (
    <div class="overlay">
      <TopBar title={info.name} onBack={props.onCancel} />
      <p class="muted">{info.hint}</p>
      <div class="col grow" style={{ justifyContent: 'center' }}>
        <Game {...props} />
      </div>
    </div>
  );
}
