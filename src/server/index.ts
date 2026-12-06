// Cloudflare Worker: liefert die Web-App aus und leitet Spiele an Durable Objects.

import { createGame, GameError, apply, join, nextDeadline, tick, viewFor } from '../shared/game';
import type { ClientMsg, GameSettings, GameState, ServerMsg, Ship } from '../shared/types';

export interface Env {
  ASSETS: Fetcher;
  GAME: DurableObjectNamespace;
  SHIPS: DurableObjectNamespace;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const IDLE_CLEANUP_MS = 24 * 60 * 60 * 1000;

export function randomCode(len = 6): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
  });
}

function shipsStub(env: Env) {
  return env.SHIPS.get(env.SHIPS.idFromName('all'));
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;

    if (req.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET,POST,PUT,DELETE',
          'access-control-allow-headers': 'content-type',
        },
      });
    }

    // Aktuelle Version (von vite als /version.json gebaut), mit CORS für die APK.
    if (path === '/api/version') {
      const res = await env.ASSETS.fetch(new Request(new URL('/version.json', url)));
      if (!res.ok) return json({ error: 'Keine Versionsinfo' }, 404);
      return json(await res.json());
    }

    if (path === '/api/ships' || path.startsWith('/api/ships/')) {
      return shipsStub(env).fetch(req);
    }

    if (path === '/api/games' && req.method === 'POST') {
      const body = (await req.json()) as {
        shipId: string;
        roomIds?: string[];
        settings?: Partial<GameSettings>;
      };
      const shipRes = await shipsStub(env).fetch(`https://x/api/ships/${encodeURIComponent(body.shipId)}`);
      if (!shipRes.ok) return json({ error: 'Schiff nicht gefunden.' }, 404);
      const ship = (await shipRes.json()) as Ship;
      const allRooms = ship.decks.flatMap((d) => d.rooms.map((r) => ({ ...r, name: r.name, deck: d.name })));
      const rooms = body.roomIds?.length ? allRooms.filter((r) => body.roomIds!.includes(r.id)) : allRooms;
      if (rooms.length === 0) return json({ error: 'Bitte mindestens einen Raum auswählen.' }, 400);

      for (let attempt = 0; attempt < 5; attempt++) {
        const code = randomCode();
        const stub = env.GAME.get(env.GAME.idFromName(code));
        const captainKey = randomCode(16);
        const res = await stub.fetch('https://x/init', {
          method: 'POST',
          body: JSON.stringify({
            code,
            captainKey,
            shipId: ship.id,
            shipName: ship.name,
            rooms: rooms.map(({ id, name, code: c, deck }) => ({ id, name, code: c, deck })),
            parrotCode: ship.parrotCode,
            leakCodes: ship.leakCodes,
            settings: body.settings,
          }),
        });
        if (res.status === 409) continue;
        if (!res.ok) return json({ error: 'Spiel konnte nicht angelegt werden.' }, 500);
        return json({ code, captainKey });
      }
      return json({ error: 'Kein freier Spielcode gefunden.' }, 500);
    }

    const m = path.match(/^\/api\/games\/([A-Z0-9]{6})\/(ws|exists)$/);
    if (m) {
      const stub = env.GAME.get(env.GAME.idFromName(m[1]));
      return stub.fetch(new Request(`https://x/${m[2]}`, req));
    }

    if (path.startsWith('/api/')) return json({ error: 'Unbekannt' }, 404);
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;

// ---------------------------------------------------------------------------

interface Attachment {
  playerId: string | null;
}

export class GameRoom implements DurableObject {
  private state: GameState | null = null;

  constructor(
    private ctx: DurableObjectState,
    _env: Env,
  ) {
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<GameState>('state')) ?? null;
    });
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/init') {
      if (this.state) return new Response('exists', { status: 409 });
      const opts = await req.json<Parameters<typeof createGame>[0]>();
      this.state = createGame(opts);
      await this.save();
      return new Response('ok');
    }
    if (url.pathname === '/exists') {
      return json(this.state ? { exists: true, shipName: this.state.shipName, phase: this.state.phase } : { exists: false }, this.state ? 200 : 404);
    }
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket erwartet', { status: 426 });
      if (!this.state) return new Response('Spiel nicht gefunden', { status: 404 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ playerId: null } satisfies Attachment);
      return new Response(null, { status: 101, webSocket: client });
    }
    return new Response('not found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (!this.state || typeof data !== 'string') return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    const now = Date.now();
    if (msg.t === 'ping') {
      this.send(ws, { t: 'pong', serverNow: now });
      return;
    }
    const att = ws.deserializeAttachment() as Attachment;
    try {
      if (msg.t === 'hello') {
        join(this.state, msg.playerId, msg.name, msg.captainKey);
        ws.serializeAttachment({ playerId: msg.playerId } satisfies Attachment);
      } else {
        if (!att.playerId) throw new GameError('Bitte zuerst beitreten.');
        tick(this.state, now, Math.random);
        const out = apply(this.state, att.playerId, msg, now, Math.random);
        if (out) this.send(ws, { t: 'scanResult', ...out });
      }
    } catch (e) {
      const message = e instanceof GameError ? e.message : 'Unerwarteter Fehler.';
      if (!(e instanceof GameError)) console.error(e);
      this.send(ws, { t: 'error', message });
      if (msg.t !== 'hello') this.broadcastTo(ws);
      return;
    }
    await this.commit();
  }

  async webSocketClose(ws: WebSocket) {
    try {
      ws.close();
    } catch {
      /* schon zu */
    }
  }

  async alarm() {
    if (!this.state) return;
    const now = Date.now();
    const deadline = nextDeadline(this.state);
    if (deadline === null && this.ctx.getWebSockets().length === 0) {
      const last = this.state.log.at(-1)?.at ?? 0;
      if (now - last > IDLE_CLEANUP_MS) {
        await this.ctx.storage.deleteAll();
        this.state = null;
        return;
      }
    }
    tick(this.state, now, Math.random);
    await this.commit();
  }

  private async save() {
    await this.ctx.storage.put('state', this.state);
  }

  private async commit() {
    if (!this.state) return;
    await this.save();
    const d = nextDeadline(this.state);
    await this.ctx.storage.setAlarm(d ?? Date.now() + IDLE_CLEANUP_MS);
    this.broadcast();
  }

  private send(ws: WebSocket, msg: ServerMsg) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      /* Verbindung weg */
    }
  }

  private broadcastTo(ws: WebSocket) {
    const att = ws.deserializeAttachment() as Attachment;
    if (!this.state || !att?.playerId) return;
    this.send(ws, { t: 'state', view: viewFor(this.state, att.playerId, Date.now()) });
  }

  private broadcast() {
    for (const ws of this.ctx.getWebSockets()) this.broadcastTo(ws);
  }
}

// ---------------------------------------------------------------------------

export class ShipRegistry implements DurableObject {
  constructor(
    private ctx: DurableObjectState,
    _env: Env,
  ) {}

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const id = decodeURIComponent(url.pathname.replace(/^\/api\/ships\/?/, ''));

    if (!id && req.method === 'GET') {
      const all = await this.ctx.storage.list<Ship>({ prefix: 'ship:' });
      return json([...all.values()].sort((a, b) => a.name.localeCompare(b.name)));
    }
    if (!id && req.method === 'POST') {
      const body = await req.json<Partial<Ship>>();
      const ship: Ship = {
        id: randomCode(10),
        name: (body.name ?? 'Neues Schiff').slice(0, 40),
        decks: [],
        parrotCode: randomCode(),
        leakCodes: [randomCode(), randomCode()],
      };
      await this.ctx.storage.put(`ship:${ship.id}`, ship);
      return json(ship, 201);
    }
    const existing = id ? await this.ctx.storage.get<Ship>(`ship:${id}`) : undefined;
    if (!existing) return json({ error: 'Schiff nicht gefunden.' }, 404);
    if (req.method === 'GET') return json(existing);
    if (req.method === 'PUT') {
      const body = await req.json<Ship>();
      const ship = sanitizeShip(existing, body);
      await this.ctx.storage.put(`ship:${id}`, ship);
      return json(ship);
    }
    if (req.method === 'DELETE') {
      await this.ctx.storage.delete(`ship:${id}`);
      return json({ ok: true });
    }
    return json({ error: 'Methode nicht erlaubt' }, 405);
  }
}

/** Übernimmt Namen und Struktur vom Client, vergibt Codes aber nur serverseitig. */
export function sanitizeShip(existing: Ship, body: Ship): Ship {
  const oldRooms = new Map(existing.decks.flatMap((d) => d.rooms).map((r) => [r.id, r]));
  const usedCodes = new Set<string>([existing.parrotCode, ...existing.leakCodes]);
  const decks = (body.decks ?? []).slice(0, 10).map((d) => ({
    id: String(d.id || randomCode(8)).slice(0, 20),
    name: String(d.name ?? 'Deck').slice(0, 30),
    rooms: (d.rooms ?? []).slice(0, 40).map((r) => {
      const old = oldRooms.get(r.id);
      let code = old?.code ?? randomCode();
      while (usedCodes.has(code)) code = randomCode();
      usedCodes.add(code);
      return { id: old ? old.id : randomCode(8), name: String(r.name ?? 'Raum').slice(0, 30), code };
    }),
  }));
  return { ...existing, name: String(body.name ?? existing.name).slice(0, 40), decks };
}
