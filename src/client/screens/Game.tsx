import { useEffect, useRef, useState } from 'preact/hooks';
import type { Nav } from '../main';
import type { ClientMsg, PlayerView, PublicPlayer } from '../../shared/types';
import { QR_HELP } from '../../shared/game';
import { minigameInfo } from '../../shared/minigames';
import { connect, PUBLIC_URL, storage, type Connection } from '../api';
import { fmtSecs, QrImage, QrScanner, secondsLeft, toast, TopBar, useNow } from '../ui';
import { MinigameHost } from '../minigames';
import { useBack } from '../back';
import { feedbackEvents, loopingSound } from '../../shared/feedback';
import { keepAwake, LOOP_MS, play, playSound, vibrate } from '../sound';
import { SoundSettings } from '../SoundSettings';

export function Game({ nav, code, name }: { nav: Nav; code: string; name: string }) {
  const [view, setView] = useState<PlayerView | null>(null);
  const [offset, setOffset] = useState(0);
  const [online, setOnline] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [taskIndex, setTaskIndex] = useState<number | null>(null);
  const [showSound, setShowSound] = useState(false);
  const conn = useRef<Connection | null>(null);
  const lastView = useRef<PlayerView | null>(null);

  useEffect(() => {
    const c = connect(code, name, {
      onState: (v, o) => {
        // Ton und Vibration bei Sabotage, Besprechung, Tod und Spielende.
        for (const ev of feedbackEvents(lastView.current, v)) play(ev);
        lastView.current = v;
        setView(v);
        setOffset(o);
      },
      onError: (m) => {
        toast(m, true);
        if (m.includes('läuft schon') || m.includes('Namen')) {
          // Beitritt gescheitert: zurück zum Beitreten.
          storage.setLastGame(null);
          nav({ name: 'join', code });
        }
      },
      onScan: (r) => {
        toast(r.message, !r.ok);
        if (r.ok) setScanning(false);
        if (r.taskIndex !== undefined) setTaskIndex(r.taskIndex);
      },
      onStatus: setOnline,
    });
    conn.current = c;
    return () => c.close();
  }, [code, name]);

  const send = (m: ClientMsg) => conn.current?.send(m);
  useBack(scanning, () => setScanning(false));
  useBack(taskIndex !== null, () => setTaskIndex(null));
  const now = useNow(offset);

  // Dauer-Alarme: Leck bis gestopft, Besprechungs-Alarm bis alle da sind.
  // Der erste Klang kommt aus feedbackEvents, hier nur die Wiederholungen.
  const loop = loopingSound(view, now);
  useEffect(() => {
    if (!loop) return;
    const id = setInterval(() => playSound(loop), LOOP_MS[loop] ?? 3000);
    return () => clearInterval(id);
  }, [loop]);

  // Bildschirm anlassen, solange das Spiel läuft (sonst schläft die App ein).
  const running = view?.phase === 'playing' || view?.phase === 'meeting';
  useEffect(() => {
    keepAwake(running);
    return () => keepAwake(false);
  }, [running]);

  // Minispiel schließen, wenn das Spiel nicht mehr läuft.
  useEffect(() => {
    if (view && view.phase !== 'playing') {
      setTaskIndex(null);
      setScanning(false);
    }
  }, [view?.phase]);

  if (!view || !view.me)
    return (
      <>
        <TopBar title={`Spiel ${code}`} onBack={() => nav({ name: 'home' })} />
        <p class="muted center">{online ? 'Gehe an Bord …' : 'Verbinde …'}</p>
      </>
    );

  const me = view.me;

  if (taskIndex !== null && me.tasks[taskIndex]) {
    const task = me.tasks[taskIndex];
    if (task.done) {
      // Vom Server erledigt (z. B. Ankerwinde, ein anderer hat geholfen),
      // oder ein anderer hat dieselbe Aufgabe schneller erledigt.
      setTimeout(() => {
        setTaskIndex(null);
        toast(task.taken ? 'Die Aufgabe hat schon jemand anderes erledigt. Hier ist eine neue.' : 'Aufgabe erledigt! ⚓');
      });
    }
    return (
      <MinigameHost
        id={task.minigame}
        rooms={view.rooms}
        helpCode={QR_HELP + me.id}
        done={task.done}
        onDone={() => {
          send({ t: 'taskDone', index: taskIndex });
          setTaskIndex(null);
          toast('Aufgabe erledigt! ⚓');
        }}
        onCancel={() => setTaskIndex(null)}
      />
    );
  }

  if (scanning)
    return (
      <div class="overlay">
        <TopBar title="QR-Code scannen" onBack={() => setScanning(false)} />
        <QrScanner onCode={(c) => send({ t: 'scan', code: c })} />
      </div>
    );

  const header = (
    <div class="topbar">
      <span class={`status-dot ${online ? '' : 'off'}`} title={online ? 'verbunden' : 'getrennt'} />
      <h2 class="grow">{me.name}</h2>
      {me.isCaptain && <span class="pill gold">Kapitän</span>}
      <span class="pill">{view.code}</span>
      <button class="ghost small" style={{ flex: '0 0 auto' }} title="Ton & Vibration" onClick={() => setShowSound(!showSound)}>
        {showSound ? '✕' : '🔊'}
      </button>
    </div>
  );

  return (
    <>
      {header}
      {showSound && <SoundSettings inGame={running} />}
      {view.phase !== 'lobby' && <CrewProgress view={view} />}
      {view.phase === 'lobby' && <Lobby view={view} send={send} />}
      {view.phase === 'playing' && <Playing view={view} now={now} send={send} onScan={() => setScanning(true)} onTask={setTaskIndex} />}
      {view.phase === 'meeting' && <Meeting view={view} now={now} send={send} />}
      {view.phase === 'ended' && <Ended view={view} nav={nav} />}
      {view.lastResult && view.phase !== 'ended' && <ResultOverlay view={view} />}
    </>
  );
}

// ---------------------------------------------------------------------------

function Lobby({ view, send }: { view: PlayerView; send: (m: ClientMsg) => void }) {
  const me = view.me!;
  const joinUrl = `${PUBLIC_URL}/?join=${view.code}`;
  return (
    <>
      <div class="card center">
        <p class="muted">Beitrittscode</p>
        <div class="bigcode">{view.code}</div>
        <div class="qr">
          <QrImage data={joinUrl} />
        </div>
        <p class="muted">Schiff: {view.shipName} · {view.rooms.length} Räume</p>
      </div>
      <div class="card">
        <h3>An Bord ({view.players.length})</h3>
        <div class="list">
          {view.players.map((p) => (
            <div class="list-item">
              <span class="name">{p.name}</span>
              {p.isCaptain && <span class="pill gold">Kapitän</span>}
              {me.isCaptain && !p.isCaptain && (
                <button class="ghost small" style={{ flex: '0 0 auto' }} onClick={() => send({ t: 'captainKick', playerId: p.id })}>
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      <div class="card">
        <p class="muted">
          {view.settings.mutineers} Meuterer · {view.settings.tasksPerPlayer} Aufgaben pro Spieler (gemeinsam für die ganze
          Mannschaft) · Sturm {view.settings.stormEnabled ? 'an' : 'aus'}
        </p>
        {view.settings.stormEnabled && <p class="muted">⛈ Sicher vor dem Sturm: {safeRoomNames(view)}</p>}
        <p class="muted">🦜 Papagei: {parrotAreaText(view)}</p>
      </div>
      <div class="spacer" />
      {me.isCaptain ? (
        <button class="green big" disabled={view.players.length < 3} onClick={() => send({ t: 'start' })}>
          Leinen los! ({view.players.length} Spieler)
        </button>
      ) : (
        <p class="muted center">Warte, bis der Kapitän ablegt …</p>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------

function Playing(props: {
  view: PlayerView;
  now: number;
  send: (m: ClientMsg) => void;
  onScan: () => void;
  onTask: (i: number) => void;
}) {
  const { view, now, send } = props;
  const me = view.me!;
  const [confirmDead, setConfirmDead] = useState(false);
  const mut = me.role === 'mutineer';
  const curIdx = me.tasks.findIndex((t) => !t.done);
  const cur = curIdx >= 0 ? me.tasks[curIdx] : null;
  const curRoom = cur && view.rooms.find((r) => r.id === cur.roomId);
  // Gemeinsamer Pool: Zähler der eigenen Aufgaben (bei Meuterern Tarn-Aufgaben, sieht gleich aus).
  const myDone = me.tasks.filter((t) => t.done && !t.taken).length;
  const ghost = !me.alive;
  const lying = ghost && !!me.lyingUntil && now < me.lyingUntil;
  const lieLeft = lying ? secondsLeft(me.lyingUntil!, now) : 0;

  // Signal, sobald die Liegezeit vorbei ist: ab jetzt als Geist weiterspielen.
  const wasLying = useRef(lying);
  useEffect(() => {
    if (wasLying.current && !lying && ghost) {
      // Bewusst ohne Ton: sonst hört man im Raum, dass hier eine Leiche lag.
      vibrate([200, 100, 200, 100, 600]);
      toast('👻 Steh leise auf: Du spukst jetzt als Geist weiter!');
    }
    wasLying.current = lying;
  }, [lying]);

  return (
    <>
      {view.leak && (
        <div class="alarm leak">
          💧 LECK IM RUMPF! {fmtSecs(secondsLeft(view.leak.endsAt, now))}
          <div style={{ fontWeight: 400, fontSize: '0.9rem' }}>
            Scannt beide Leck-Codes! Gestopft: {view.leak.fixed.filter(Boolean).length}/2
          </div>
        </div>
      )}
      {view.storm && me.alive && (
        <div class="alarm storm">
          ⛈ STURM! ALLE AN DECK! {fmtSecs(secondsLeft(view.storm.endsAt, now))}
          <div style={{ fontWeight: 400, fontSize: '0.9rem' }}>
            {view.storm.iAmSafe
              ? 'Du bist in Sicherheit. Spiel normal weiter.'
              : view.settings.stormSafeRooms?.length
                ? `Schnell in einen sicheren Raum und dort scannen: ${safeRoomNames(view)}`
                : 'Scanne schnell irgendeinen Raum-Code!'}
          </div>
        </div>
      )}

      <RoleBanner view={view} now={now} send={send} lying={lying} />

      {lying ? (
        <div class="card">
          <p style={{ fontSize: '1.3rem', fontWeight: 700 }}>☠ Liegen bleiben: {fmtSecs(lieLeft)}</p>
          <p class="muted">Scannen und Aufgaben sind so lange gesperrt. Beginnt vorher eine Besprechung, darfst du sofort aufstehen.</p>
        </div>
      ) : ghost && mut ? null : (
        <div class="card brass">
          <h3>{mut ? 'Deine Tarn-Aufgabe' : 'Deine aktuelle Aufgabe'}</h3>
          {cur && curRoom ? (
            <>
              <p style={{ fontSize: '1.3rem', fontWeight: 700 }}>📍 {curRoom.name}</p>
              <p class="muted">
                {minigameInfo(cur.minigame).name} · deine {myDone + 1}. Aufgabe
              </p>
            </>
          ) : (
            <p>Alle Aufgaben der Mannschaft sind erledigt! 🎉{view.parrotFound ? '' : ' Jetzt fehlt nur noch der Papagei.'}</p>
          )}
        </div>
      )}

      <div class="spacer" />
      {!lying && (
        <button class="big" onClick={props.onScan}>
          📷 QR-Code scannen
        </button>
      )}
      {me.alive && (
        <div class="row">
          <button class="danger" onClick={() => send({ t: 'report' })}>
            Leiche gefunden
          </button>
          <button
            class="secondary"
            disabled={me.emergenciesLeft <= 0}
            onClick={() => confirm('Alle in den Schiffsbauch rufen?') && send({ t: 'emergency' })}
          >
            Notfall-Treffen ({me.emergenciesLeft})
          </button>
        </div>
      )}
      {me.alive &&
        (confirmDead ? (
          <div class="card danger">
            <p>Wurdest du wirklich gemeuchelt? Leg dich hin und bleib still liegen.</p>
            <div class="row">
              <button class="ghost" onClick={() => setConfirmDead(false)}>
                Abbrechen
              </button>
              <button
                class="danger"
                onClick={() => {
                  send({ t: 'imDead' });
                  setConfirmDead(false);
                }}
              >
                Ja, ich bin tot
              </button>
            </div>
          </div>
        ) : (
          <button class="ghost" onClick={() => setConfirmDead(true)}>
            ☠ Ich bin tot
          </button>
        ))}
      {me.isCaptain && <CaptainPanel view={view} send={send} />}
    </>
  );
}

/** Für alle sichtbarer Fortschritt der Mannschaft: Aufgaben + Papagei. Leuchtet kurz auf, wenn eine Aufgabe dazukommt. */
function CrewProgress({ view }: { view: PlayerView }) {
  const tp = view.taskProgress;
  const prev = useRef(tp?.done ?? 0);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    const done = tp?.done ?? 0;
    if (done > prev.current) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 1200);
      prev.current = done;
      return () => clearTimeout(t);
    }
    prev.current = done;
  }, [tp?.done]);

  const pct = tp && tp.total ? Math.round((tp.done / tp.total) * 100) : 0;
  return (
    <div class={`crew-progress ${flash ? 'flash' : ''}`}>
      {tp ? (
        <>
          <div class="row">
            <span class="muted">⚓ Aufgaben der Mannschaft</span>
            <strong style={{ flex: '0 0 auto' }}>
              {pct}% · {tp.done}/{tp.total}
            </strong>
          </div>
          <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={tp.total} aria-valuenow={tp.done}>
            <div style={{ width: `${pct}%` }} />
          </div>
          {!tp.live && view.phase !== 'ended' && <p class="muted small">Stand der letzten Besprechung</p>}
        </>
      ) : (
        <p class="muted small">Der Aufgaben-Fortschritt ist in diesem Spiel geheim.</p>
      )}
      <p class="muted small">
        🦜 Papagei: {view.parrotFound ? 'gefunden!' : `noch versteckt, ${parrotAreaText(view)}`}
      </p>
    </div>
  );
}

/** Wo der Papagei ungefähr steckt (Decks oder Räume, vom Kapitän beim Anlegen gewählt). */
function parrotAreaText(view: PlayerView): string {
  const a = view.settings.parrotArea ?? [];
  return a.length ? `irgendwo in: ${a.join(', ')}` : 'irgendwo auf dem Schiff';
}

function safeRoomNames(view: PlayerView): string {
  const ids = view.settings.stormSafeRooms ?? [];
  if (!ids.length) return 'jeder Raum';
  return view.rooms
    .filter((r) => ids.includes(r.id))
    .map((r) => r.name)
    .join(', ');
}

/** So lange muss ein Meuterer auf das verdeckte Banner drücken, um zu meucheln. */
const LONG_PRESS_MS = 800;

/**
 * Rollen-Banner: verdeckt, bis man tippt. Aufgeklappt zeigt es die Rolle und
 * beim Meuterer das Werkzeug. Links und rechts hat jeder einen weißen Strich.
 * Beim Meuterer ist der linke dunkler, solange das Entermesser abkühlt, der
 * rechte, solange kein Leck geht. So sieht er seine Abklingzeiten auch verdeckt,
 * andere erkennen es mit einem schnellen Blick aber nicht.
 */
function RoleBanner({ view, now, send, lying }: { view: PlayerView; now: number; send: (m: ClientMsg) => void; lying: boolean }) {
  const me = view.me!;
  const [reveal, setReveal] = useState(false);
  const mut = me.role === 'mutineer';
  const ghost = !me.alive;
  const allies = view.players.filter((p) => p.role === 'mutineer' && p.id !== me.id);
  const killCooling = mut && (ghost || now < me.killReadyAt);
  const leakCooling = mut && now < view.leakReadyAt;
  const open = ghost || reveal;

  // Langes Drücken auf das verdeckte Banner: Der Meuterer meuchelt, ohne das
  // Banner aufzudecken. Bei der Mannschaft passiert dasselbe (nichts klappt auf),
  // damit niemand am Verhalten etwas erkennt.
  const nowRef = useRef(now);
  nowRef.current = now;
  const timer = useRef<number | null>(null);
  const longPressed = useRef(false);
  const cancelPress = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  const startPress = () => {
    cancelPress();
    longPressed.current = false;
    if (ghost || reveal) return;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      longPressed.current = true;
      if (!mut) return;
      if (nowRef.current >= me.killReadyAt) {
        // Nur leise Vibration, wie beim Knopf „Gemeuchelt!“.
        vibrate([40, 40, 40]);
        send({ t: 'kill' });
      } else {
        // Entermesser kühlt noch ab: ein ganz kurzes Zucken.
        vibrate(15);
      }
    }, LONG_PRESS_MS);
  };
  useEffect(() => cancelPress, []);

  return (
    <div
      class={`role-banner ${ghost ? 'ghost' : reveal ? me.role : 'covered'}`}
      onPointerDown={startPress}
      onPointerUp={cancelPress}
      onPointerLeave={cancelPress}
      onPointerCancel={cancelPress}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (longPressed.current) {
          longPressed.current = false;
          return;
        }
        if (!ghost) setReveal(!reveal);
      }}
    >
      <span class={`edge left ${killCooling ? 'cooling' : ''}`} />
      <span class={`edge right ${leakCooling ? 'cooling' : ''}`} />
      {ghost ? (
        <>
          <h2>👻 Du bist ein Geist {mut ? '(Meuterer)' : '(Mannschaft)'}</h2>
          {lying ? (
            <p class="muted">Bleib still liegen. Nach dem Signal stehst du leise auf und spukst als Geist weiter.</p>
          ) : (
            <p class="muted">
              {mut
                ? 'Meucheln kannst du nicht mehr, aber du kannst weiter Lecks schlagen. Kein Wort zu den Lebenden!'
                : 'Erledige weiter deine Aufgaben, sie zählen für die Mannschaft. Kein Wort zu den Lebenden!'}
            </p>
          )}
        </>
      ) : reveal ? (
        <>
          <h2>{mut ? '🏴‍☠️ Du bist Meuterer' : '⚓ Du bist Mannschaft'}</h2>
          <p class="muted">
            {mut
              ? allies.length
                ? `Mit dir meutern: ${allies.map((a) => a.name).join(', ')}`
                : 'Du meuterst allein.'
              : 'Erledige deine Aufgaben, finde den Papagei und entlarve die Meuterer.'}
          </p>
        </>
      ) : (
        <p class="muted">Tippen, um deine Rolle zu sehen</p>
      )}
      {open && mut && !lying && <MutineerTools view={view} now={now} send={send} ghost={ghost} />}
      {reveal && !ghost && <p class="muted small">Tippen zum Verdecken</p>}
    </div>
  );
}

function MutineerTools({
  view,
  now,
  send,
  ghost,
}: {
  view: PlayerView;
  now: number;
  send: (m: ClientMsg) => void;
  ghost: boolean;
}) {
  const me = view.me!;
  const killIn = secondsLeft(me.killReadyAt, now);
  const leakIn = secondsLeft(view.leakReadyAt, now);
  const busy = !!view.leak || !!view.storm;
  return (
    // Tippen auf die Knöpfe soll das Banner nicht zuklappen.
    <div class="mutineer-tools" onClick={(e) => e.stopPropagation()}>
      <div class="row">
        {!ghost && (
          <button
            class="danger"
            disabled={killIn > 0}
            onClick={() => {
              // Nur leise Vibration: ein Ton würde den Meuterer verraten.
              vibrate([40, 40, 40]);
              send({ t: 'kill' });
            }}
            title="Nach einem Mord drücken, damit die Abklingzeit startet"
          >
            {killIn > 0 ? `Entermesser: ${fmtSecs(killIn)}` : '🗡 Gemeuchelt!'}
          </button>
        )}
        <button class="secondary" disabled={leakIn > 0 || busy} onClick={() => send({ t: 'leak' })}>
          {leakIn > 0 ? `Leck: ${fmtSecs(leakIn)}` : '💧 Leck schlagen'}
        </button>
      </div>
      <p class="muted" style={{ fontSize: '0.75rem' }}>
        {ghost
          ? 'Als Geist kannst du nur noch Lecks schlagen.'
          : 'Tippe jemandem auf die Schulter, dann drück „Gemeuchelt!“. Danach musst du warten. Unauffälliger: lange auf das verdeckte Banner drücken, das zählt auch als „Gemeuchelt!“.'}
      </p>
    </div>
  );
}

function CaptainPanel({ view, send }: { view: PlayerView; send: (m: ClientMsg) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div class="card">
      <button class="ghost small" onClick={() => setOpen(!open)}>
        {open ? '▲' : '▼'} Kapitäns-Werkzeug
      </button>
      {open && (
        <>
          <p class="muted">Tote korrigieren (verrät keine Rollen):</p>
          <PlayerAliveList players={view.players} send={send} />
          <div class="row">
            <button class="secondary small" onClick={() => confirm('Spiel für die Mannschaft beenden?') && send({ t: 'captainEnd', winner: 'crew' })}>
              Mannschaft siegt
            </button>
            <button class="secondary small" onClick={() => confirm('Spiel für die Meuterer beenden?') && send({ t: 'captainEnd', winner: 'mutineers' })}>
              Meuterer siegen
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function PlayerAliveList({ players, send }: { players: PublicPlayer[]; send: (m: ClientMsg) => void }) {
  return (
    <div class="list">
      {players.map((p) => (
        <div class={`list-item ${p.alive ? '' : 'dead'}`}>
          <span class="name">{p.name}</span>
          <button
            class={`small ${p.alive ? 'danger' : 'green'}`}
            style={{ flex: '0 0 auto', textDecoration: 'none' }}
            onClick={() => send({ t: 'captainSetAlive', playerId: p.id, alive: !p.alive })}
          >
            {p.alive ? 'tot' : 'lebt'}
          </button>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------

function Meeting({ view, now, send }: { view: PlayerView; now: number; send: (m: ClientMsg) => void }) {
  const me = view.me!;
  const m = view.meeting!;
  const caller = view.players.find((p) => p.id === m.calledBy)?.name ?? '?';
  const alive = view.players.filter((p) => p.alive);
  const voted = alive.filter((p) => p.hasVoted).length;
  const arrived = alive.filter((p) => p.inMeeting).length;
  const iAmHere = view.players.find((p) => p.id === me.id)?.inMeeting;

  return (
    <>
      {m.stage === 'gather' && (
        <div class={`alarm meeting`}>
          <div style={{ fontSize: '1.6rem' }}>{m.reason === 'body' ? '☠ Leiche gefunden!' : '🔔 Notfall-Treffen!'}</div>
          <div style={{ fontWeight: 400 }}>{caller} ruft alle in den Schiffsbauch.</div>
          <div class="bigcode" style={{ fontSize: '1.8rem' }}>{fmtSecs(secondsLeft(m.gatherEndsAt, now))}</div>
          <div style={{ fontWeight: 400, fontSize: '0.9rem' }}>
            Im Schiffsbauch: {arrived}/{alive.length}
          </div>
        </div>
      )}
      {m.stage === 'gather' &&
        me.alive &&
        (iAmHere ? (
          <p class="muted center">✓ Du bist da. Gleich geht es los, sobald alle da sind.</p>
        ) : (
          <button class="big green" onClick={() => send({ t: 'inMeeting' })}>
            Bin im Meeting
          </button>
        ))}

      {m.stage === 'discuss' && (
        <div class="card brass center">
          <h2>⚓ Besprechung im Schiffsbauch</h2>
          <p>Diskutiert jetzt in echt. Wer bereit ist, drückt „Abstimmen“. Dann habt ihr {view.settings.voteSeconds} Sekunden.</p>
        </div>
      )}

      {m.stage === 'vote' && (
        <div class="card brass center">
          <h2>🗳 Abstimmung</h2>
          <p class="bigcode" style={{ fontSize: '1.8rem' }}>
            {fmtSecs(secondsLeft(m.voteEndsAt, now))}
          </p>
          <p class="muted">
            {voted}/{alive.length} haben gewählt. Wer nicht wählt, enthält sich. Über Bord geht nur, wer mehr als die Hälfte
            aller Stimmen bekommt.
          </p>
        </div>
      )}

      {!me.alive && <p class="muted center">👻 Geister schweigen und stimmen nicht ab.</p>}

      {me.alive && m.stage === 'vote' && (
        <div class="card">
          <h3>{m.myVote ? 'Du hast abgestimmt' : 'Wer ist Meuterer?'}</h3>
          <div class="list">
            {alive.map((p) => (
              <button
                class={m.myVote === p.id ? '' : 'secondary'}
                disabled={!!m.myVote}
                onClick={() => confirm(`Für ${p.name} stimmen?`) && send({ t: 'vote', target: p.id })}
              >
                {p.name}
                {p.id === me.id ? ' (du)' : ''} {p.hasVoted ? '✓' : ''}
              </button>
            ))}
            <button class={m.myVote === 'skip' ? '' : 'ghost'} disabled={!!m.myVote} onClick={() => send({ t: 'vote', target: 'skip' })}>
              Enthalten
            </button>
          </div>
        </div>
      )}

      <div class="card">
        <h3>
          Mannschaft · {alive.length} von {view.players.length} leben
        </h3>
        <div class="list">
          {view.players.map((p) => (
            <div class={`list-item ${p.alive ? '' : 'dead'}`}>
              <span class="name">
                {p.alive ? '🙂' : p.ejected ? '🌊' : '☠'} {p.name}
              </span>
              {p.role === 'mutineer' && <span class="pill red">Meuterer</span>}
              {p.ejected && p.role === 'crew' && <span class="pill">Mannschaft</span>}
              {p.alive ? <span class="pill green">lebt</span> : <span class="pill">tot</span>}
              {m.stage === 'gather' && p.alive && p.inMeeting && <span class="pill">da ✓</span>}
              {m.stage === 'vote' && p.alive && p.hasVoted && <span class="pill">🗳 ✓</span>}
            </div>
          ))}
        </div>
      </div>

      {m.stage === 'discuss' && me.alive && (
        <button class="big" onClick={() => confirm('Abstimmung für alle starten?') && send({ t: 'startVote' })}>
          🗳 Abstimmen
        </button>
      )}

      {me.isCaptain && (
        <div class="card">
          <h3>Kapitän</h3>
          <p class="muted">Wer wurde gemeuchelt und hat es nicht gemeldet? Hier korrigieren:</p>
          <PlayerAliveList players={view.players} send={send} />
          <button class="secondary small" onClick={() => confirm('Besprechung jetzt beenden? Wer nicht gewählt hat, enthält sich.') && send({ t: 'captainEndMeeting' })}>
            Besprechung beenden
          </button>
        </div>
      )}
    </>
  );
}

function ResultOverlay({ view }: { view: PlayerView }) {
  const r = view.lastResult!;
  const ej = view.players.find((p) => p.id === r.ejectedId);
  const nameOf = (id: string) => (id === 'skip' ? 'Enthaltung' : view.players.find((p) => p.id === id)?.name ?? '?');
  const mut = r.ejectedRole === 'mutineer';
  return (
    <div class={`overlay result ${ej ? (mut ? 'mutineer' : 'crew') : 'nobody'}`}>
      {ej ? (
        <>
          <div class="result-icon">🌊</div>
          <div class="result-name">{ej.name}</div>
          <div class="result-sub">geht über Bord</div>
          <div class={`result-role ${mut ? 'mutineer' : 'crew'}`}>{mut ? '🏴‍☠️ MEUTERER' : '⚓ MANNSCHAFT'}</div>
          <h2>{mut ? 'Erwischt! Das war ein Meuterer.' : 'Daneben! Das war ein Mitglied der Mannschaft.'}</h2>
        </>
      ) : (
        <>
          <div class="result-icon">⚓</div>
          <div class="result-name">Niemand geht über Bord.</div>
          <p>Keine absolute Mehrheit für einen Spieler.</p>
        </>
      )}
      <div class="card">
        {Object.entries(r.tally)
          .sort((a, b) => b[1] - a[1])
          .map(([id, n]) => (
            <div class="row">
              <span>{nameOf(id)}</span>
              <span style={{ flex: '0 0 auto' }}>{'🗳'.repeat(n)}</span>
            </div>
          ))}
      </div>
    </div>
  );
}

function Ended({ view, nav }: { view: PlayerView; nav: Nav }) {
  const crewWon = view.winner === 'crew';
  const meWon = view.me!.role === (crewWon ? 'crew' : 'mutineer');
  useEffect(() => storage.setLastGame(null), []);
  return (
    <>
      <div class={`role-banner ${crewWon ? 'crew' : 'mutineer'}`}>
        <h1 style={{ fontSize: '2rem' }}>{crewWon ? '⚓ Die Mannschaft siegt!' : '🏴‍☠️ Die Meuterer siegen!'}</h1>
        <p>{view.winReason}</p>
        <h2 style={{ marginTop: '10px' }}>{meWon ? 'Du hast gewonnen!' : 'Du hast verloren.'}</h2>
      </div>
      <div class="card">
        <h3>Wer war wer?</h3>
        <div class="list">
          {view.players.map((p) => (
            <div class="list-item">
              <span class="name">
                {p.name} {!p.alive && (p.ejected ? '🌊' : '☠')}
              </span>
              <span class={`pill ${p.role === 'mutineer' ? 'red' : ''}`}>{p.role === 'mutineer' ? 'Meuterer' : 'Mannschaft'}</span>
            </div>
          ))}
        </div>
      </div>
      <div class="spacer" />
      <button class="big" onClick={() => nav({ name: 'home' })}>
        Zurück zum Hafen
      </button>
    </>
  );
}
