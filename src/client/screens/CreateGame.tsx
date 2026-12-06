import { useEffect, useState } from 'preact/hooks';
import type { Nav } from '../main';
import { DEFAULT_SETTINGS, type GameSettings, type Ship, type TaskBarMode } from '../../shared/types';
import { api, storage } from '../api';
import { toast, TopBar } from '../ui';

const NUMBERS: { key: keyof GameSettings; label: string; hint: string }[] = [
  {
    key: 'tasksPerPlayer',
    label: 'Aufgaben pro Spieler',
    hint: 'Ergibt mal Anzahl der Mannschaft die Aufgaben fürs ganze Spiel. Wer sie erledigt, ist egal',
  },
  { key: 'mutineers', label: 'Anzahl Meuterer', hint: 'Höchstens knapp unter der Hälfte' },
  { key: 'killCooldown', label: 'Meuchel-Abklingzeit (s)', hint: 'Wartezeit zwischen zwei Morden' },
  { key: 'leakCountdown', label: 'Leck-Countdown (s)', hint: 'So lange hat die Mannschaft zum Stopfen' },
  { key: 'leakCooldown', label: 'Leck-Abklingzeit (s)', hint: 'Wartezeit zwischen zwei Lecks' },
  { key: 'stormCountdown', label: 'Sturm-Countdown (s)', hint: 'So lange hat jeder zum Scannen' },
  { key: 'gatherSeconds', label: 'Alarm Besprechung (s)', hint: 'So lange klingelt „Leiche gefunden“, bis alle „Bin im Meeting“ gedrückt haben' },
  { key: 'voteSeconds', label: 'Abstimmung (s)', hint: 'Zeit zum geheimen Abstimmen, nachdem jemand „Abstimmen“ drückt' },
  { key: 'ghostLieSeconds', label: 'Liegezeit Tote (s)', hint: 'So lange bleibt ein Toter liegen, dann spukt er als Geist weiter' },
  { key: 'emergencyMeetings', label: 'Notfall-Treffen pro Spieler', hint: 'Wie oft jeder alle zusammenrufen darf' },
];

export function CreateGame({ nav }: { nav: Nav }) {
  const [ships, setShips] = useState<Ship[] | null>(null);
  const [shipId, setShipId] = useState('');
  const [off, setOff] = useState<Set<string>>(new Set());
  const [settings, setSettings] = useState<GameSettings>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('meuterei.settings') ?? '{}');
      // Alte Einstellungen (vor dem neuen Besprechungs-Ablauf): Abstimmzeit neu auf Standard.
      if (saved.gatherSeconds === undefined) delete saved.voteSeconds;
      delete saved.discussionSeconds;
      // Papagei-Versteck und sichere Räume hängen am Schiff, nicht an den Regeln.
      delete saved.parrotArea;
      delete saved.stormSafeRooms;
      return { ...DEFAULT_SETTINGS, ...saved };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const [name, setName] = useState(storage.name());
  const [busy, setBusy] = useState(false);
  // Papagei-Suchgebiet: ganze Decks oder einzelne Räume (IDs).
  const [parrotDecks, setParrotDecks] = useState<Set<string>>(new Set());
  const [parrotRooms, setParrotRooms] = useState<Set<string>>(new Set());
  // Sichere Räume beim Sturm, je Schiff gemerkt.
  const [safe, setSafe] = useState<Set<string>>(new Set());
  useEffect(() => {
    setParrotDecks(new Set());
    setParrotRooms(new Set());
    try {
      setSafe(new Set(JSON.parse(localStorage.getItem(`meuterei.safeRooms.${shipId}`) ?? '[]')));
    } catch {
      setSafe(new Set());
    }
  }, [shipId]);
  const toggle = (set: Set<string>, id: string, apply: (s: Set<string>) => void) => {
    const n = new Set(set);
    n.has(id) ? n.delete(id) : n.add(id);
    apply(n);
  };

  useEffect(() => {
    api
      .ships()
      .then((s) => {
        setShips(s);
        const last = localStorage.getItem('meuterei.lastShip');
        setShipId(s.find((x) => x.id === last)?.id ?? s[0]?.id ?? '');
      })
      .catch((e) => toast(e.message, true));
  }, []);

  const ship = ships?.find((s) => s.id === shipId);
  const rooms = ship?.decks.flatMap((d) => d.rooms) ?? [];
  const active = rooms.filter((r) => !off.has(r.id));
  const parrotArea =
    ship?.decks.flatMap((d) =>
      parrotDecks.has(d.id) ? [d.name] : d.rooms.filter((r) => parrotRooms.has(r.id)).map((r) => r.name),
    ) ?? [];
  const safeActive = active.filter((r) => safe.has(r.id)).map((r) => r.id);

  const create = async () => {
    if (!ship || !name.trim()) return;
    setBusy(true);
    try {
      localStorage.setItem('meuterei.settings', JSON.stringify(settings));
      localStorage.setItem('meuterei.lastShip', ship.id);
      localStorage.setItem(`meuterei.safeRooms.${ship.id}`, JSON.stringify([...safe]));
      storage.setName(name.trim());
      const { code, captainKey } = await api.createGame(
        ship.id,
        active.map((r) => r.id),
        { ...settings, parrotArea, stormSafeRooms: settings.stormEnabled ? safeActive : [] },
      );
      storage.setCaptainKey(code, captainKey);
      nav({ name: 'game', code, name_: name.trim() });
    } catch (e) {
      toast((e as Error).message, true);
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar title="Neues Spiel" onBack={() => nav({ name: 'home' })} />
      <label>
        Dein Name (du bist Kapitän und spielst mit)
        <input value={name} maxLength={20} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </label>

      <div class="card">
        <h3>Schiff</h3>
        {ships?.length === 0 && (
          <>
            <p class="muted">Noch kein Schiff angelegt.</p>
            <button onClick={() => nav({ name: 'ships' })}>Schiff anlegen</button>
          </>
        )}
        {!!ships?.length && (
          <select value={shipId} onChange={(e) => setShipId((e.target as HTMLSelectElement).value)}>
            {ships.map((s) => (
              <option value={s.id}>{s.name}</option>
            ))}
          </select>
        )}
        {ship?.decks.map((d) => (
          <div class="col" style={{ gap: '4px' }}>
            <span class="muted">{d.name}</span>
            {d.rooms.map((r) => (
              <label class="check">
                <input
                  type="checkbox"
                  checked={!off.has(r.id)}
                  onChange={() => {
                    const n = new Set(off);
                    n.has(r.id) ? n.delete(r.id) : n.add(r.id);
                    setOff(n);
                  }}
                />
                {r.name}
              </label>
            ))}
          </div>
        ))}
        {ship && <p class="muted">{active.length} Räume aktiv</p>}
      </div>

      <div class="card">
        <h3>Regeln</h3>
        {NUMBERS.map((n) => (
          <label>
            {n.label}
            <input
              type="number"
              inputMode="numeric"
              value={settings[n.key] as number}
              onInput={(e) => setSettings({ ...settings, [n.key]: Number((e.target as HTMLInputElement).value) })}
            />
            <span class="muted" style={{ fontSize: '0.75rem' }}>
              {n.hint}
            </span>
          </label>
        ))}
        <label class="check">
          <input
            type="checkbox"
            checked={settings.stormEnabled}
            onChange={() => setSettings({ ...settings, stormEnabled: !settings.stormEnabled })}
          />
          Sturm-Alarme (alle 3 bis 8 Minuten)
        </label>
        <label>
          Crew-Fortschrittsbalken
          <select
            value={settings.taskBar}
            onChange={(e) => setSettings({ ...settings, taskBar: (e.target as HTMLSelectElement).value as TaskBarMode })}
          >
            <option value="always">Immer sichtbar (sofort nach jeder Aufgabe)</option>
            <option value="meetings">Nur in Besprechungen aktualisieren</option>
            <option value="never">Geheim (erst am Spielende)</option>
          </select>
        </label>
      </div>

      {ship && (
        <div class="card">
          <h3>🦜 Wo ist der Papagei versteckt?</h3>
          <p class="muted" style={{ fontSize: '0.75rem' }}>
            Alle sehen im Spiel das Suchgebiet. Nichts angekreuzt heißt: irgendwo auf dem Schiff.
          </p>
          {ship.decks.map((d) => (
            <div class="col" style={{ gap: '4px' }}>
              <label class="check">
                <input type="checkbox" checked={parrotDecks.has(d.id)} onChange={() => toggle(parrotDecks, d.id, setParrotDecks)} />
                <strong>Ganzes Deck: {d.name}</strong>
              </label>
              {!parrotDecks.has(d.id) &&
                d.rooms.map((r) => (
                  <label class="check" style={{ marginLeft: '24px' }}>
                    <input type="checkbox" checked={parrotRooms.has(r.id)} onChange={() => toggle(parrotRooms, r.id, setParrotRooms)} />
                    {r.name}
                  </label>
                ))}
            </div>
          ))}
          <p class="muted">Suchgebiet: {parrotArea.length ? parrotArea.join(', ') : 'ganzes Schiff'}</p>
        </div>
      )}

      {ship && settings.stormEnabled && (
        <div class="card">
          <h3>⛈ Sichere Räume beim Sturm</h3>
          <p class="muted" style={{ fontSize: '0.75rem' }}>
            Bei Sturm muss jeder in einen dieser Räume und dort den Raum-Code scannen. Wer es nicht schafft, geht über Bord.
            Nichts angekreuzt heißt: jeder Raum ist sicher.
          </p>
          {ship.decks.map((d) => {
            const rs = d.rooms.filter((r) => !off.has(r.id));
            return rs.length ? (
              <div class="col" style={{ gap: '4px' }}>
                <span class="muted">{d.name}</span>
                {rs.map((r) => (
                  <label class="check">
                    <input type="checkbox" checked={safe.has(r.id)} onChange={() => toggle(safe, r.id, setSafe)} />
                    {r.name}
                  </label>
                ))}
              </div>
            ) : null;
          })}
          <p class="muted">{safeActive.length ? `${safeActive.length} ${safeActive.length === 1 ? "sicherer Raum" : "sichere Räume"}` : 'Jeder Raum ist sicher'}</p>
        </div>
      )}

      <button class="green big" disabled={!ship || active.length === 0 || !name.trim() || busy} onClick={create}>
        {busy ? 'Lege an …' : 'Spiel anlegen'}
      </button>
    </>
  );
}
