// Meuterei-Testbots: 10 Spieler per WebSocket, im Browser auf der Meuterei-Seite ausführen.
// Nutzung: startBots('ABC123')  – Steuerung über window.bots
(function () {
  const NAMES = ['Anna', 'Ben', 'Clara', 'David', 'Emma', 'Felix', 'Greta', 'Hannes', 'Ida', 'Jonas'];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const log = [];
  const say = (t) => { log.push(new Date().toLocaleTimeString() + ' ' + t); if (log.length > 300) log.shift(); };
  const auto = { tasks: true, vote: true, storm: true, kill: true, report: true, taskMin: 40, taskMax: 110 };

  function makeBot(code, name, idx) {
    const b = { name, id: 'bot-' + code + '-' + idx, ws: null, view: null, offset: 0, next: {}, closed: false, lastError: null };
    b.now = () => Date.now() + b.offset;
    b.send = (m) => { if (b.ws && b.ws.readyState === 1) b.ws.send(JSON.stringify(m)); };
    b.open = () => {
      b.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/games/' + code + '/ws');
      b.ws.onopen = () => b.send({ t: 'hello', playerId: b.id, name });
      b.ws.onmessage = (ev) => {
        const m = JSON.parse(ev.data);
        if (m.t === 'state') { b.offset = m.view.serverNow - Date.now(); onState(b, m.view); }
        else if (m.t === 'error') { b.lastError = m.message; say(name + ': Fehler ' + m.message); }
      };
      b.ws.onclose = () => { if (!b.closed) setTimeout(b.open, 1000); };
    };
    b.open();
    b.ping = setInterval(() => b.send({ t: 'ping' }), 20000);
    return b;
  }

  function onState(b, v) {
    const old = b.view; b.view = v;
    if (old && old.phase !== v.phase) {
      b.next = {};
      if (v.phase === 'playing' && old.phase === 'lobby' && v.me) say(b.name + ' ist ' + (v.me.role === 'mutineer' ? 'MEUTERER' : 'Crew'));
    }
  }

  function step(b, all) {
    const v = b.view; if (!v || !v.me) return;
    const me = v.me, now = b.now();
    const lying = me.lyingUntil && now < me.lyingUntil;
    if (v.phase === 'playing') {
      // Aufgaben (auch als Geist)
      const i = me.tasks.findIndex((t) => !t.done);
      if (auto.tasks && i >= 0 && !lying) {
        if (!b.next.task) b.next.task = now + rnd(auto.taskMin, auto.taskMax) * 1000;
        else if (now >= b.next.task) { b.send({ t: 'taskDone', index: i }); say(b.name + ' erledigt Aufgabe ' + (i + 1)); b.next.task = 0; }
      }
      // Sturm: irgendeinen Raum scannen
      if (auto.storm && v.storm && !v.storm.iAmSafe && me.alive && v.rooms.length) {
        if (!b.next.storm) b.next.storm = now + rnd(5, Math.max(8, (v.storm.endsAt - now) / 1000 * 0.6)) * 1000;
        else if (now >= b.next.storm) { b.send({ t: 'scan', code: pick(v.rooms).code }); say(b.name + ' sucht Schutz vor dem Sturm'); b.next.storm = 0; }
      } else b.next.storm = 0;
      // Meuterer-Bot meuchelt einen anderen Bot
      if (auto.kill && me.role === 'mutineer' && me.alive && now >= me.killReadyAt) {
        if (!b.next.kill) b.next.kill = now + rnd(30, 90) * 1000;
        else if (now >= b.next.kill) {
          b.next.kill = 0;
          const victims = all.filter((o) => o !== b && o.view && o.view.me && o.view.me.alive && o.view.me.role !== 'mutineer');
          if (victims.length) {
            const o = pick(victims);
            b.send({ t: 'kill' });
            setTimeout(() => o.send({ t: 'imDead' }), 1500);
            say(b.name + ' (Meuterer) meuchelt ' + o.name);
            if (auto.report) {
              const finder = pick(all.filter((x) => x !== o && x !== b && x.view && x.view.me && x.view.me.alive));
              if (finder) setTimeout(() => { if (finder.view.phase === 'playing') { finder.send({ t: 'report' }); say(finder.name + ' meldet eine Leiche'); } }, rnd(25, 70) * 1000);
            }
          }
        }
      }
    }
    // Besprechung (Ticket 023): Alarm -> "Bin im Meeting" -> Diskussion -> jemand drückt "Abstimmen" -> 15 s abstimmen.
    if (v.phase === 'meeting' && v.meeting && me.alive && v.meeting.stage === 'gather') {
      const here = (v.players.find((p) => p.id === me.id) || {}).inMeeting;
      if (!here) {
        if (!b.next.arrive) b.next.arrive = now + rnd(2, 12) * 1000;
        else if (now >= b.next.arrive) { b.send({ t: 'inMeeting' }); say(b.name + ' ist im Schiffsbauch'); b.next.arrive = 0; }
      }
    } else b.next.arrive = 0;
    // Drückt kein Mensch "Abstimmen", tut es nach 40 s ein Bot.
    if (v.phase === 'meeting' && v.meeting && auto.vote && me.alive && v.meeting.stage === 'discuss') {
      if (!b.next.startVote) b.next.startVote = now + rnd(40, 60) * 1000;
      else if (now >= b.next.startVote) { b.send({ t: 'startVote' }); say(b.name + ' drückt Abstimmen'); b.next.startVote = 0; }
    } else b.next.startVote = 0;
    if (v.phase === 'meeting' && v.meeting && auto.vote && me.alive && !v.meeting.myVote && v.meeting.stage === 'vote') {
      if (!b.next.vote) b.next.vote = now + rnd(2, Math.min(12, Math.max(3, (v.meeting.voteEndsAt - now) / 1000 - 2))) * 1000;
      else if (now >= b.next.vote) {
        const others = v.players.filter((p) => p.alive && p.id !== me.id && !(p.role === 'mutineer' && me.role === 'mutineer'));
        let target = 'skip';
        if (others.length && (me.role === 'mutineer' || Math.random() < 0.55)) target = pick(others).id;
        b.send({ t: 'vote', target });
        const tn = target === 'skip' ? 'niemanden' : (v.players.find((p) => p.id === target) || {}).name;
        say(b.name + ' stimmt für ' + tn);
        b.next.vote = 0;
      }
    } else b.next.vote = 0;
  }

  window.startBots = function (code, count) {
    code = String(code).trim().toUpperCase();
    if (window.bots) window.bots.stop();
    const list = NAMES.slice(0, count || 10).map((n, i) => makeBot(code, n, i));
    const timer = setInterval(() => list.forEach((b) => { try { step(b, list); } catch (e) { say(b.name + ': ' + e.message); } }), 1000);
    const find = (n) => list.find((b) => b.name.toLowerCase() === String(n).toLowerCase());
    window.bots = {
      list, log, auto,
      status() {
        return list.map((b) => {
          const v = b.view, me = v && v.me;
          return { name: b.name, verbunden: b.ws && b.ws.readyState === 1, phase: v && v.phase,
            rolle: me && me.role, lebt: me && me.alive, aufgaben: me ? me.tasks.filter((t) => t.done).length + '/' + me.tasks.length : '-', fehler: b.lastError };
        });
      },
      send(name, msg) { const b = find(name); if (b) b.send(msg); return !!b; },
      dead(name) { return this.send(name, { t: 'imDead' }); },
      report(name) { return this.send(name, { t: 'report' }); },
      emergency(name) { return this.send(name, { t: 'emergency' }); },
      leak(name) { return this.send(name, { t: 'leak' }); },
      stop() { clearInterval(timer); list.forEach((b) => { b.closed = true; clearInterval(b.ping); b.ws && b.ws.close(); }); },
    };
    say('Bots treten Spiel ' + code + ' bei');
    return list.length;
  };
})();
