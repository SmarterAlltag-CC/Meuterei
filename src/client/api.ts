// Verbindung zum Server: REST für Schiffe/Spielanlage, WebSocket fürs Spiel.

import type { ClientMsg, GameSettings, PlayerView, ServerMsg, Ship } from '../shared/types';

/** In der Android-App zeigt das auf den Cloudflare-Server, im Browser bleibt es leer. */
export const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

/** Öffentliche Adresse der Web-App (für Beitritts-QR-Codes). */
export const PUBLIC_URL: string =
  (import.meta.env.VITE_PUBLIC_URL as string | undefined) || API_BASE || location.origin;

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_BASE + path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Fehler ${res.status}`);
  return data as T;
}

export const api = {
  ships: () => req<Ship[]>('/api/ships'),
  ship: (id: string) => req<Ship>(`/api/ships/${id}`),
  createShip: (name: string) => req<Ship>('/api/ships', { method: 'POST', body: JSON.stringify({ name }) }),
  saveShip: (ship: Ship) => req<Ship>(`/api/ships/${ship.id}`, { method: 'PUT', body: JSON.stringify(ship) }),
  deleteShip: (id: string) => req<{ ok: true }>(`/api/ships/${id}`, { method: 'DELETE' }),
  createGame: (shipId: string, roomIds: string[], settings: Partial<GameSettings>) =>
    req<{ code: string; captainKey: string }>('/api/games', {
      method: 'POST',
      body: JSON.stringify({ shipId, roomIds, settings }),
    }),
  gameExists: (code: string) =>
    req<{ exists: boolean; shipName?: string; phase?: string }>(`/api/games/${code}/exists`),
};

// ---- Lokale Identität ----

const LS = {
  playerId: 'meuterei.playerId',
  name: 'meuterei.name',
  lastGame: 'meuterei.lastGame',
  captain: (code: string) => `meuterei.captain.${code}`,
};

export function playerId(): string {
  let id = localStorage.getItem(LS.playerId);
  if (!id) {
    id = crypto.getRandomValues(new Uint32Array(4)).join('-');
    localStorage.setItem(LS.playerId, id);
  }
  return id;
}

export const storage = {
  name: () => localStorage.getItem(LS.name) ?? '',
  setName: (n: string) => localStorage.setItem(LS.name, n),
  lastGame: () => localStorage.getItem(LS.lastGame),
  setLastGame: (c: string | null) => (c ? localStorage.setItem(LS.lastGame, c) : localStorage.removeItem(LS.lastGame)),
  captainKey: (code: string) => localStorage.getItem(LS.captain(code)) ?? undefined,
  setCaptainKey: (code: string, key: string) => localStorage.setItem(LS.captain(code), key),
};

// ---- WebSocket mit automatischem Wiederverbinden ----

export interface Connection {
  send(msg: ClientMsg): void;
  close(): void;
}

export interface ConnectionHandlers {
  onState(view: PlayerView, clockOffset: number): void;
  onError(message: string): void;
  onScan(result: { ok: boolean; message: string; taskIndex?: number }): void;
  onStatus(connected: boolean): void;
}

export function connect(code: string, name: string, h: ConnectionHandlers): Connection {
  let ws: WebSocket | null = null;
  let closed = false;
  let retry = 0;
  let pingTimer: ReturnType<typeof setInterval> | undefined;
  let offset = 0;
  const queue: ClientMsg[] = [];

  const wsUrl = () => {
    const base = API_BASE || location.origin;
    return base.replace(/^http/, 'ws') + `/api/games/${code}/ws`;
  };

  const open = () => {
    ws = new WebSocket(wsUrl());
    ws.onopen = () => {
      retry = 0;
      h.onStatus(true);
      ws!.send(JSON.stringify({ t: 'hello', playerId: playerId(), name, captainKey: storage.captainKey(code) } satisfies ClientMsg));
      while (queue.length) ws!.send(JSON.stringify(queue.shift()));
      pingTimer = setInterval(() => ws?.readyState === 1 && ws.send(JSON.stringify({ t: 'ping' })), 20_000);
    };
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data as string) as ServerMsg;
      if (msg.t === 'state') {
        offset = msg.view.serverNow - Date.now();
        h.onState(msg.view, offset);
      } else if (msg.t === 'error') h.onError(msg.message);
      else if (msg.t === 'scanResult') h.onScan(msg);
    };
    ws.onclose = () => {
      clearInterval(pingTimer);
      h.onStatus(false);
      if (closed) return;
      retry = Math.min(retry + 1, 6);
      setTimeout(open, 300 * retry);
    };
  };

  // Beim Zurückkehren in die App sofort neu verbinden.
  const onVisible = () => {
    if (document.visibilityState === 'visible' && ws && ws.readyState > 1) open();
  };
  document.addEventListener('visibilitychange', onVisible);

  open();
  return {
    send(msg) {
      if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
      else queue.push(msg);
    },
    close() {
      closed = true;
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(pingTimer);
      ws?.close();
    },
  };
}
