# 002 – Cloudflare Worker mit Durable Objects

Status: in Arbeit

## Ziel
Server, der Spiele in Echtzeit an alle Handys pusht.

## Akzeptanzkriterien
- [ ] `POST /api/games` legt Spiel an, liefert Code + captainKey
- [ ] `/api/games/:code/ws` WebSocket mit Hibernation, `hello` tritt bei/verbindet neu
- [ ] Timer (Abstimmung, Leck, Sturm) laufen über DO-Alarme
- [ ] `/api/ships` CRUD in `ShipRegistry`, Codes nur serverseitig vergeben
- [ ] Spiele werden nach 24 h Inaktivität gelöscht
- [ ] läuft lokal mit `wrangler dev`

## Dateien
src/server/index.ts, wrangler.jsonc
