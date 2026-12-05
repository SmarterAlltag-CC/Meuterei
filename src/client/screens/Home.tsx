import { useEffect, useState } from 'preact/hooks';
import type { Nav } from '../main';
import { api, storage } from '../api';
import { APK_DOWNLOAD_URL, APP_VERSION, checkForUpdate, type AppVersion } from '../version';

export function Home({ nav }: { nav: Nav }) {
  const [code, setCode] = useState('');
  const [resume, setResume] = useState<string | null>(null);
  const [update, setUpdate] = useState<AppVersion | null>(null);

  useEffect(() => {
    checkForUpdate().then(setUpdate);
  }, []);

  useEffect(() => {
    const last = storage.lastGame();
    if (!last) return;
    api
      .gameExists(last)
      .then((r) => (r.exists && r.phase !== 'ended' ? setResume(last) : storage.setLastGame(null)))
      .catch(() => storage.setLastGame(null));
  }, []);

  return (
    <>
      <div class="center col" style={{ marginTop: '6vh', gap: '4px' }}>
        <img src="/icon.svg" alt="" style={{ width: '96px', alignSelf: 'center' }} />
        <h1>MEUTEREI</h1>
        <p class="muted">Wer an Bord führt Böses im Schilde?</p>
      </div>
      <div class="spacer" />
      {update && (
        <div class="card brass">
          <p>
            Neue Version <b>{update.label}</b> verfügbar (installiert: {APP_VERSION.label}).
          </p>
          {/* Externe Links öffnet die Android-App im System-Browser. */}
          <a class="btn" href={APK_DOWNLOAD_URL} style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}>
            APK herunterladen
          </a>
        </div>
      )}
      {resume && (
        <div class="card brass">
          <p>Du warst zuletzt im Spiel <b>{resume}</b>.</p>
          <button class="green" onClick={() => nav({ name: 'game', code: resume, name_: storage.name() })}>
            Zurück an Bord
          </button>
        </div>
      )}
      <div class="card">
        <input
          class="code"
          maxLength={6}
          placeholder="SPIELCODE"
          value={code}
          onInput={(e) => setCode((e.target as HTMLInputElement).value.toUpperCase())}
        />
        <button class="big" disabled={code.length !== 6} onClick={() => nav({ name: 'join', code })}>
          An Bord gehen
        </button>
        <button class="secondary" onClick={() => nav({ name: 'join' })}>
          Mit QR-Code beitreten
        </button>
      </div>
      <button class="green big" onClick={() => nav({ name: 'create' })}>
        Neues Spiel anlegen
      </button>
      <div class="row">
        <button class="ghost" onClick={() => nav({ name: 'ships' })}>
          Schiffe verwalten
        </button>
        <button class="ghost" onClick={() => nav({ name: 'tester' })}>
          Minispiele testen
        </button>
      </div>
      <p class="muted center" style={{ fontSize: '0.75rem', marginTop: '16px' }}>
        Version {APP_VERSION.label} · {APP_VERSION.commit}
      </p>
    </>
  );
}
