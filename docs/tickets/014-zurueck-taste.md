# 014 – Android-Zurück-Taste navigiert in der App

Status: erledigt

## Ziel
Gemeldet von Tobias: Die Zurück-Taste von Android beendet die App, statt eine
Seite zurückzugehen.

## Akzeptanzkriterien
- [x] Zurück schließt zuerst Minispiel, Scanner, Druckbogen oder Schiff-Editor
- [x] Von Unterseiten geht Zurück zur Startseite
- [x] Im laufenden Spiel bleibt man im Spiel (kein versehentliches Verlassen)
- [x] Nur auf der Startseite beendet Zurück die App
- [x] Gleiches Verhalten im Browser/PWA (Browser-Zurück)

## Dateien
src/client/back.ts, main.tsx, screens/Ships.tsx, screens/Game.tsx, screens/MinigameTester.tsx, @capacitor/app
