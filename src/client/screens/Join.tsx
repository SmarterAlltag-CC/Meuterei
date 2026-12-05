import { useEffect, useState } from 'preact/hooks';
import type { Nav } from '../main';
import { api, storage } from '../api';
import { QrScanner, toast, TopBar } from '../ui';

/** Liest einen Spielcode aus einem gescannten Beitritts-QR-Code. */
function codeFromScan(raw: string): string | null {
  try {
    const u = new URL(raw);
    const j = u.searchParams.get('join');
    if (j) return j.toUpperCase();
  } catch {
    /* kein Link */
  }
  const m = raw.trim().toUpperCase().match(/^[A-Z0-9]{6}$/);
  return m ? m[0] : null;
}

export function Join({ nav, code: initial }: { nav: Nav; code?: string }) {
  const [code, setCode] = useState(initial ?? '');
  const [found, setFound] = useState<{ shipName?: string; phase?: string } | null>(null);
  const [name, setName] = useState(storage.name());

  useEffect(() => {
    if (code.length !== 6) return setFound(null);
    api
      .gameExists(code)
      .then(setFound)
      .catch(() => {
        toast('Kein Spiel mit diesem Code gefunden.', true);
        setCode('');
      });
  }, [code]);

  if (!code)
    return (
      <>
        <TopBar title="Beitreten" onBack={() => nav({ name: 'home' })} />
        <p class="muted">Scanne den Beitritts-Code auf dem Handy des Kapitäns.</p>
        <QrScanner
          onCode={(raw) => {
            const c = codeFromScan(raw);
            if (c) setCode(c);
            else toast('Das ist kein Beitritts-Code.', true);
          }}
        />
      </>
    );

  const go = () => {
    storage.setName(name.trim());
    nav({ name: 'game', code, name_: name.trim() });
  };

  return (
    <>
      <TopBar title="Beitreten" onBack={() => nav({ name: 'home' })} />
      <div class="card center">
        <div class="bigcode">{code}</div>
        {found ? <p>Schiff: {found.shipName}</p> : <p class="muted">Suche …</p>}
        {found && found.phase !== 'lobby' && (
          <p class="muted">Das Spiel läuft schon. Nur wer schon an Bord war, kommt wieder rein.</p>
        )}
      </div>
      <form
        class="col"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && found) go();
        }}
      >
        <label>
          Dein Name
          <input autoFocus value={name} maxLength={20} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </label>
        <button class="big" type="submit" disabled={!name.trim() || !found}>
          An Bord gehen
        </button>
      </form>
    </>
  );
}
