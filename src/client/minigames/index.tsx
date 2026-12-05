import type { FunctionComponent } from 'preact';
import type { Room } from '../../shared/types';
import { minigameInfo } from '../../shared/minigames';
import { TopBar } from '../ui';
import { Cannon, Cargo, Chest, Helm, Inspect, Lookout, Pump, Winch } from './part1';
import { Chart, Colors, Cook, Kraken, Memory, Ropes, Sails, SortCargo } from './part2';
import { Bail, Compass, Knot } from './part3';

export interface MinigameProps {
  onDone: () => void;
  rooms: Room[];
  /** Ankerwinde: Code, den ein anderer Spieler scannen muss. */
  helpCode: string;
  /** Vom Server bestätigt erledigt (für Ankerwinde). */
  done: boolean;
}

const REGISTRY: Record<string, FunctionComponent<MinigameProps>> = {
  pump: Pump,
  helm: Helm,
  winch: Winch,
  chest: Chest,
  lookout: Lookout,
  cannon: Cannon,
  inspect: Inspect,
  cargo: Cargo,
  ropes: Ropes,
  kraken: Kraken,
  sails: Sails,
  sort: SortCargo,
  chart: Chart,
  memory: Memory,
  colors: Colors,
  cook: Cook,
  knot: Knot,
  compass: Compass,
  bail: Bail,
};

export function MinigameHost(props: MinigameProps & { id: string; onCancel: () => void }) {
  const info = minigameInfo(props.id);
  const Game = REGISTRY[props.id] ?? Pump;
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
