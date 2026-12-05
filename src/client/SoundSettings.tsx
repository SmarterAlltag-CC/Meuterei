import { useState } from 'preact/hooks';
import { ALL_EVENTS, EVENT_NAMES, keepAwake, play, prefs } from './sound';

/** Ton, Vibration und Bildschirm-Wachhalten ein- und ausschalten, Klänge probehören. */
export function SoundSettings({ inGame }: { inGame: boolean }) {
  const [sound, setSound] = useState(prefs.sound());
  const [vib, setVib] = useState(prefs.vibrate());
  const [awake, setAwake] = useState(prefs.awake());
  const [demo, setDemo] = useState(false);

  return (
    <div class="card">
      <h3>Ton & Vibration</h3>
      <label class="check">
        <span class="grow">🔊 Soundeffekte</span>
        <input
          type="checkbox"
          checked={sound}
          onChange={(e) => {
            const on = (e.target as HTMLInputElement).checked;
            prefs.setSound(on);
            setSound(on);
          }}
        />
      </label>
      <label class="check">
        <span class="grow">📳 Vibration</span>
        <input
          type="checkbox"
          checked={vib}
          onChange={(e) => {
            const on = (e.target as HTMLInputElement).checked;
            prefs.setVibrate(on);
            setVib(on);
          }}
        />
      </label>
      <label class="check">
        <span class="grow">☀️ Bildschirm im Spiel anlassen</span>
        <input
          type="checkbox"
          checked={awake}
          onChange={(e) => {
            const on = (e.target as HTMLInputElement).checked;
            prefs.setAwake(on);
            setAwake(on);
            keepAwake(inGame);
          }}
        />
      </label>
      <p class="muted" style={{ fontSize: '0.75rem' }}>
        Ist das Handy gesperrt, schläft die App und meldet keine Alarme. Lass den Bildschirm an und steck das Handy
        mit dem Display zum Körper ein. Auf dem iPhone kommt der Alarm als Ton, Vibration gibt es dort nur beim Tippen.
      </p>
      <button class="ghost small" onClick={() => setDemo(!demo)}>
        {demo ? '▲' : '▼'} Klänge probehören
      </button>
      {demo && (
        <div class="list">
          {ALL_EVENTS.map((ev) => (
            <button class="secondary small" onClick={() => play(ev)}>
              ▶ {EVENT_NAMES[ev]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
