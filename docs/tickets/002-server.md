# 002 – Cloudflare Worker mit Durable Objects

Status: erledigt

## Ziel
Server, der Spiele in Echtzeit an alle Handys pusht.

## Akzeptanzkriterien
- [x] `POST /api/games` legt Spiel an, liefert Code + captainKey
- [x] `/api/games/:code/ws` WebSocket mit Hibernation, `hello` tritt bei/verbindet neu
- [x] Timer (Abstimmung, Leck, Sturm) laufen über DO-Alarme
- [x] `/api/ships` CRUD in `ShipRegistry`, Codes nur serverseitig vergeben
- [x] Spiele werden nach 24 h Inaktivität gelöscht
- [x] läuft lokal mit `wrangler dev`

## Dateien
src/server/index.ts, wrangler.jsonc
