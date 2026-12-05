// Rauchtest gegen einen laufenden Server: node scripts/smoke.mjs [http://127.0.0.1:8787]
const BASE = process.argv[2] ?? 'http://127.0.0.1:8787';
const j = async (path, init) => {
  const r = await fetch(BASE + path, { ...init, headers: { 'content-type': 'application/json' } });
  const d = await r.json();
  if (!r.ok) throw new Error(path + ': ' + JSON.stringify(d));
  return d;
};
const assert = (c, m) => { if (!c) { console.error('FEHLER:', m); process.exit(1); } else console.log('ok -', m); };

let ship = await j('/api/ships', { method: 'POST', body: JSON.stringify({ name: 'Smoke' }) });
ship = await j(`/api/ships/${ship.id}`, { method: 'PUT', body: JSON.stringify({ ...ship, decks: [{ id: 'd', name: 'Oberdeck', rooms: [{ id: 'x', name: 'Kombüse' }, { id: 'y', name: 'Kajüte' }] }] }) });
assert(ship.decks[0].rooms.every((r) => r.code.length === 6), 'Räume bekommen Codes');
const { code, captainKey } = await j('/api/games', { method: 'POST', body: JSON.stringify({ shipId: ship.id, settings: { gatherSeconds: 30, voteSeconds: 15 } }) });

function player(name, key) {
  const id = 'id-' + name;
  const ws = new WebSocket(BASE.replace('http', 'ws') + `/api/games/${code}/ws`);
  const p = { id, name, ws, view: null, waiters: [], errors: [], scans: [] };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === 'state') { p.view = m.view; p.waiters = p.waiters.filter((w) => !w(m.view)); }
    if (m.t === 'error') p.errors.push(m.message);
    if (m.t === 'scanResult') p.scans.push(m);
  };
  p.ready = new Promise((r) => (ws.onopen = () => { ws.send(JSON.stringify({ t: 'hello', playerId: id, name, captainKey: key })); r(); }));
  p.send = (m) => ws.send(JSON.stringify(m));
  p.until = (pred, ms = 3000) => new Promise((res, rej) => {
    if (p.view && pred(p.view)) return res(p.view);
    const t = setTimeout(() => rej(new Error(`${name}: Zeitüberschreitung`)), ms);
    p.waiters.push((v) => { if (pred(v)) { clearTimeout(t); res(v); return true; } return false; });
  });
  return p;
}

const cap = player('Kapitän', captainKey);
await cap.ready;
await cap.until((v) => v.players.length === 1);
const others = ['Anna', 'Ben', 'Cleo'].map((n) => player(n));
await Promise.all(others.map((o) => o.ready));
const t0 = Date.now();
const last = player('Dora');
await last.ready;
await cap.until((v) => v.players.length === 5);
const lat = Date.now() - t0;
assert(lat < 500, `Neuer Spieler beim Kapitän nach ${lat} ms`);

cap.send({ t: 'start' });
const all = [cap, ...others, last];
await Promise.all(all.map((p) => p.until((v) => v.phase === 'playing')));
assert(true, 'Alle sehen den Start');
const mut = all.filter((p) => p.view.me.role === 'mutineer');
assert(mut.length === 1, 'Genau ein Meuterer');
const crew = all.filter((p) => p.view.me.role === 'crew');
assert(crew.every((c) => c.view.players.every((pp) => pp.role === undefined)), 'Crew sieht keine Rollen');

// Aufgabe scannen + erledigen
const c0 = crew[0];
const room = c0.view.rooms.find((r) => r.id === c0.view.me.tasks[0].roomId);
c0.send({ t: 'scan', code: room.code });
await new Promise((r) => setTimeout(r, 200));
assert(c0.scans.at(-1)?.taskIndex === 0, 'Scan startet Aufgabe');
c0.send({ t: 'taskDone', index: 0 });
await cap.until((v) => v.taskProgress.done === 1);
assert(true, 'Fortschritt kommt beim Kapitän an');

// Tod + Treffen + Abstimmung gegen den Meuterer
crew[1].send({ t: 'imDead' });
await cap.until((v) => v.players.find((p) => p.id === crew[1].id).alive === false);
assert(true, 'Selbstgemeldeter Tod sichtbar');
crew[2].send({ t: 'report' });
await Promise.all(all.map((p) => p.until((v) => v.phase === 'meeting')));
assert(true, 'Besprechung bei allen');
for (const p of all) if (p.view.me.alive) p.send({ t: 'inMeeting' });
await Promise.all(all.map((p) => p.until((v) => v.meeting?.stage === 'discuss')));
assert(true, 'Alle im Schiffsbauch: Alarm endet vorzeitig');
crew[0].send({ t: 'startVote' });
await Promise.all(all.map((p) => p.until((v) => v.meeting?.stage === 'vote')));
assert(true, 'Abstimmung bei allen gestartet');
for (const p of all) if (p.view.me.alive) p.send({ t: 'vote', target: p === mut[0] ? 'skip' : mut[0].id });
const end = await cap.until((v) => v.phase === 'ended');
assert(end.winner === 'crew', 'Meuterer über Bord, Mannschaft gewinnt');
assert(all.every((p) => p.errors.length === 0), 'Keine Fehlermeldungen: ' + all.flatMap((p) => p.errors).join('; '));
all.forEach((p) => p.ws.close());
await j(`/api/ships/${ship.id}`, { method: 'DELETE' });
console.log('Rauchtest bestanden.');
process.exit(0);
