# 010 – Ende-zu-Ende-Test lokal

Status: erledigt

## Ziel
Ein komplettes Spiel mit mehreren Browser-Tabs gegen `wrangler dev` durchspielen.

## Akzeptanzkriterien
- [x] Lobby-Beitritt erscheint bei allen in unter 0,5 s (lokal 15 ms, `scripts/smoke.mjs`)
- [x] Start, Aufgabe, Tod, Besprechung, Abstimmung, Leck, Sturm, Sieg geprüft
- [x] gefundene Fehler behoben

## Dateien
—

## Notiz
Rauchtest `scripts/smoke.mjs` prüft Beitritt, Start, Aufgabe, Tod, Besprechung, Abstimmung und Sieg über echte WebSockets. Leck und Sturm sind wegen ihrer Mindestzeiten in den Unit-Tests (`game.test.ts`) abgedeckt. UI per Headless-Chrome mit 4 Spielern durchgeklickt, keine Fehler.
