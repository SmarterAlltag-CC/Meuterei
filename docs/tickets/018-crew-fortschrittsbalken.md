# 018 – Crew-Fortschrittsbalken für alle sichtbar

Status: erledigt

## Ziel
Gewünscht von Tobias (2026-12-05): Der Fortschritt der Mannschafts-Aufgaben soll
für alle Spieler gut sichtbar sein. Das setzt die Meuterer unter Druck.
Regel: [SPIELREGELN.md](../SPIELREGELN.md#crew-fortschrittsbalken-2026-12-05).

## Akzeptanzkriterien
- [x] Balken klebt oben im Spielbildschirm, in Fahrt, im Schiffsbauch und am Spielende
- [x] Zeigt Prozent, erledigte/alle Aufgaben und den Papagei-Status
- [x] Leuchtet kurz auf, sobald irgendwo eine Aufgabe erledigt wurde
- [x] Tarn-Aufgaben der Meuterer zählen nicht mit
- [x] Neue Spiel-Einstellung `taskBar`: immer (Standard), nur in Besprechungen, geheim
- [x] Sichtbarkeit wird im Server entschieden (`visibleTaskProgress` in `game.ts`), mit Tests

## Dateien
src/shared/types.ts, src/shared/game.ts (+Test), src/client/screens/Game.tsx,
src/client/screens/CreateGame.tsx, src/client/styles.css
