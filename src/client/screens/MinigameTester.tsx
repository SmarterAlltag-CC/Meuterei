import { useState } from 'preact/hooks';
import type { Nav } from '../main';
import { MINIGAMES } from '../../shared/minigames';
import { MinigameHost } from '../minigames';
import { toast, TopBar } from '../ui';
import { useBack } from '../back';

const DEMO_ROOMS = [
  { id: 'a', name: 'Kombüse', code: 'TEST01' },
  { id: 'b', name: 'Kajüte', code: 'TEST02' },
  { id: 'c', name: 'Laderaum', code: 'TEST03' },
];

export function MinigameTester({ nav }: { nav: Nav }) {
  const [active, setActive] = useState<string | null>(null);
  useBack(!!active, () => setActive(null));
  if (active)
    return (
      <MinigameHost
        id={active}
        rooms={DEMO_ROOMS}
        helpCode="MEU:H:test"
        done={false}
        onDone={() => {
          toast('Geschafft! ⚓');
          setActive(null);
        }}
        onCancel={() => setActive(null)}
      />
    );

  return (
    <>
      <TopBar title="Minispiele testen" onBack={() => nav({ name: 'home' })} />
      <p class="muted">Im Tester gelten die Raum-Codes TEST01, TEST02 und TEST03.</p>
      <div class="list">
        {MINIGAMES.map((m) => (
          <div class="list-item" onClick={() => setActive(m.id)}>
            <span class="name">{m.name}</span>
            <span class="muted" style={{ flex: 2 }}>{m.hint}</span>
          </div>
        ))}
      </div>
    </>
  );
}
