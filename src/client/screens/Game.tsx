import { useEffect, useRef, useState } from 'preact/hooks';
import type { Nav } from '../main';
import type { ClientMsg, PlayerView, PublicPlayer } from '../../shared/types';
import { QR_HELP } from '../../shared/game';
import { minigameInfo } from '../../shared/minigames';
import { connect, PUBLIC_URL, storage, type Connection } from '../api';
import { fmtSecs, QrImage, QrScanner, secondsLeft, toast, TopBar, useNow } from '../ui';
import { MinigameHost } from '../minigames';
import { useBack } from '../back';
import { feedbackEvents } from '../../shared/feedback';
import { keepAwake, play, vibrate } from '../sound';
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
      // Vom Server erledigt (z. B. Ankerwinde, ein anderer hat geholfen).
      setTimeout(() => {
        setTaskIndex(null);
        toast('Aufgabe erledigt! ⚓');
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
          {view.settings.mutineers} Meuterer · {view.settings.tasksPerPlayer} Aufgaben pro Spieler · Sturm{' '}
          {view.settings.stormEnabled ? 'an' : 'aus'}
        </p>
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
  const [reveal, setReveal] = useState(false);
  const [confirmDead, setConfirmDead] = useState(false);
  const mut = me.role === 'mutineer';
  const curIdx = me.tasks.findIndex((t) => !t.done);
  const cur = curIdx >= 0 ? me.tasks[curIdx] : null;
  const curRoom = cur && view.rooms.find((r) => r.id === cur.roomId);
  const allies = view.players.filter((p) => p.role === 'mutineer' && p.id !== me.id);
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
            {view.storm.iAmSafe ? 'Du bist in Sicherheit.' : 'Scanne schnell irgendeinen Raum-Code!'}
          </div>
        </div>
      )}

      <div
        class={`role-banner ${!me.alive ? 'ghost' : reveal ? me.role : ''}`}
        onClick={() => setReveal(!reveal)}
        style={!reveal && me.alive ? { background: '#ffffff0a', border: '1px solid #ffffff22' } : {}}
      >
        {ghost ? (
          <>
            <h2>👻 Du bist ein Geist {mut ? '(Meuterer)' : '(Mannschaft)'}</h2>
            {lying ? (
              <p class="muted">
                Bleib still liegen. Nach dem Signal stehst du leise auf und spukst als Geist weiter.
              </p>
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
          <p class="muted">Tippen, um deine Rolle zu sehen (verdeckt halten!)</p>
        )}
      </div>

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
                {minigameInfo(cur.minigame).name} · Aufgabe {curIdx + 1} von {me.tasks.length}
              </p>
            </>
          ) : (
            <p>Alle Aufgaben erledigt! 🎉</p>
          )}
        </div>
      )}

      {mut && !lying && <MutineerPanel view={view} now={now} send={send} ghost={ghost} />}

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
      <p class="muted small">🦜 Papagei: {view.parrotFound ? 'gefunden!' : 'noch versteckt'}</p>
    </div>
  );
}

function MutineerPanel({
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
    <div class="card danger">
      <h3>{ghost ? '👻 Geister-Meuterer' : '🏴‍☠️ Meuterer-Werkzeug'}</h3>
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
          : 'Tippe jemandem auf die Schulter, dann drück „Gemeuchelt!“. Danach musst du warten.'}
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
  const discussing = now < m.voteStartsAt;
  const alive = view.players.filter((p) => p.alive);
  const voted = alive.filter((p) => p.hasVoted).length;

  return (
    <>
      <div class="card brass center">
        <h2>{m.reason === 'body' ? '☠ Leiche gefunden!' : '🔔 Notfall-Treffen!'}</h2>
        <p>{caller} ruft alle in den Schiffsbauch.</p>
        <p class="bigcode" style={{ fontSize: '1.8rem' }}>
          {discussing ? fmtSecs(secondsLeft(m.voteStartsAt, now)) : fmtSecs(secondsLeft(m.endsAt, now))}
        </p>
        <p class="muted">{discussing ? 'Diskutiert! Gleich wird abgestimmt.' : `Abstimmung läuft · ${voted}/${alive.length} haben gewählt`}</p>
      </div>

      {!me.alive && <p class="muted center">👻 Geister schweigen und stimmen nicht ab.</p>}

      {me.alive && !discussing && (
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
              Überspringen
            </button>
          </div>
        </div>
      )}

      <div class="card">
        <h3>Mannschaft</h3>
        <div class="list">
          {view.players.map((p) => (
            <div class={`list-item ${p.alive ? '' : 'dead'}`}>
              <span class="name">{p.name}</span>
              {p.role === 'mutineer' && <span class="pill red">Meuterer</span>}
              {p.alive && p.hasVoted && <span class="pill green">✓</span>}
            </div>
          ))}
        </div>
      </div>

      {me.isCaptain && (
        <div class="card">
          <h3>Kapitän</h3>
          <p class="muted">Wer wurde gemeuchelt und hat es nicht gemeldet? Hier korrigieren:</p>
          <PlayerAliveList players={view.players} send={send} />
          <button class="secondary small" onClick={() => confirm('Abstimmung jetzt beenden?') && send({ t: 'captainEndMeeting' })}>
            Abstimmung beenden
          </button>
        </div>
      )}
    </>
  );
}

function ResultOverlay({ view }: { view: PlayerView }) {
  const r = view.lastResult!;
  const ej = view.players.find((p) => p.id === r.ejectedId);
  const nameOf = (id: string) => (id === 'skip' ? 'Überspringen' : view.players.find((p) => p.id === id)?.name ?? '?');
  return (
    <div class="overlay" style={{ justifyContent: 'center', textAlign: 'center' }}>
      {ej ? (
        <>
          <h1 style={{ fontSize: '2rem' }}>🌊 {ej.name} geht über Bord!</h1>
          <h2>{r.ejectedRole === 'mutineer' ? 'Er war ein Meuterer.' : 'Er war kein Meuterer.'}</h2>
        </>
      ) : (
        <h1 style={{ fontSize: '2rem' }}>Niemand geht über Bord.</h1>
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
