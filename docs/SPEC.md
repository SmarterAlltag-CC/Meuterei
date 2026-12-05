# Meuterei – Spezifikation

Kurzfassung für jede neue Arbeitssitzung. Details stehen in den verlinkten Dateien;
die Arbeit ist in [tickets/](tickets/) aufgeteilt.

## Ziel
Real-Life-Sozialdeduktionsspiel ("Among Us" im echten Haus) mit Segelschiff-Thema.
Neubau einer Base44-App, die funktionierte, aber zu langsam war (5–8 s Verzögerung
zwischen Handys). Ziel: Änderungen in unter 0,5 s auf allen Handys.

## Rahmen
- Begriffe und Ablauf: [CONTEXT.md](CONTEXT.md)
- Regeln: [SPIELREGELN.md](SPIELREGELN.md)
- Minispiele: [MINISPIELE.md](MINISPIELE.md)
- Entscheidungen: [adr/](adr/) (0001 PWA + APK, 0002 Cloudflare Durable Objects)
- Sprache der App: Deutsch. Spieler: 3–30, typischerweise Familie oder Jugendgruppe.

## Architektur
| Teil | Ort | Technik |
|---|---|---|
| Spiellogik (rein, getestet) | `src/shared/game.ts` | TypeScript, Vitest |
| Typen + Protokoll | `src/shared/types.ts` | Client und Server teilen sie |
| Server | `src/server/index.ts` | Cloudflare Worker; `GameRoom` (1 Durable Object pro Spiel, WebSocket-Hibernation, Alarme für Timer); `ShipRegistry` (Schiffe) |
| Client | `src/client/` | Preact + Vite, PWA |
| Android | `android/` (Capacitor) | APK, zeigt per `VITE_API_BASE` auf den Server |

Grundsätze:
- Der Server ist die einzige Wahrheit für Rollen, Timer und Siege. Der Client
  bekommt nur seine eigene Sicht (`viewFor`) und sieht keine fremden Rollen.
- Jede Änderung wird sofort per WebSocket an alle gepusht, kein Polling.
- Spieler-Identität: zufällige ID in `localStorage`, Wiederbeitritt nach
  Verbindungsabbruch automatisch. Kapitän erkennt der Server am `captainKey`.

## QR-Codes
| Inhalt | Zweck |
|---|---|
| `MEU:R:<6 Zeichen>` | Raum (Aufgaben, Sturm) |
| `MEU:L:<6 Zeichen>` | eine der zwei Leck-Stellen |
| `MEU:P:<6 Zeichen>` | Papagei |
| `MEU:H:<Spieler-ID>` | Ankerwinde: ein anderer Spieler scannt |
| `https://…/?join=<Code>` | Spiel beitreten |
Jeder gedruckte Code steht auch als Text darunter und kann von Hand eingegeben werden.

## Bildschirme
Start · Schiffe verwalten (+ QR-Druckbogen) · Spiel anlegen · Beitreten (Code/QR) ·
Spiel: Lobby → Unterwegs → Schiffsbauch (Besprechung/Abstimmung) → Ende ·
Minispiel-Tester.

## Definition of Done (für jedes Ticket)
- `npm test` und `npm run typecheck` grün.
- Commit mit verständlicher Nachricht, Ticket-Status auf `erledigt`.
