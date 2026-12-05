# ADR 0002: Echtzeit-Backend auf Cloudflare Workers + Durable Objects

Status: angenommen (2026-12-05, Entscheidung Claude – Hosting wurde an Claude delegiert)

## Kontext
Alle Handys einer Runde müssen Ereignisse (Beitritt, Start, Leiche gemeldet,
Sabotage, Abstimmung) sofort sehen. Gespielt wird nur gelegentlich, das Backend
darf also nicht "einschlafen" und manuell geweckt werden müssen (Supabase pausiert
Gratis-Projekte nach einer Woche Inaktivität).

## Entscheidung
- **Ein Durable Object pro Spiel.** Es hält den kompletten Spielzustand im
  Speicher (plus SQLite-Persistenz) und ist die einzige Wahrheit für Regeln,
  Timer und Rollen.
- Handys verbinden sich per **WebSocket** (mit Hibernation) und bekommen
  Änderungen sofort gepusht. Kein Polling.
- Die Web-App wird als statische Assets vom selben Worker ausgeliefert.
- Schiffe (Gebäude/Decks/Räume) werden in einem eigenen Durable Object bzw. D1
  gespeichert.
- Durable Objects sind seit April 2025 im Gratis-Plan enthalten; für eine
  Familienrunde reicht das weit.

## Folgen
- Latenz im Bereich von Zehntel-Sekunden statt Sekunden.
- Der Server entscheidet über Timer (Kill-Cooldown, Sabotage-Countdown), damit
  alle Handys dasselbe sehen und niemand schummeln kann.
- Tobias braucht einen kostenlosen Cloudflare-Account fürs Deployment.
