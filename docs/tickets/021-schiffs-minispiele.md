# 021 – Neue Schiffs-Minispiele

Status: erledigt

## Ziel
Drei neue Minispiele, die es nur auf dem Segelschiff gibt (Tobias, 2026-12-05):
Knoten binden, Kompass ausrichten (echter Kompass), Wasser schöpfen (schütteln).

## Akzeptanzkriterien
- [x] Knoten binden: Seil nach Vorlage über bzw. unter sechs Pfosten führen, Fehler = von vorn
- [x] Kompass ausrichten: Handy drehen, bis der Bug auf den gefragten Kurs zeigt, 2 Kurse je 2 s halten
- [x] Wasser schöpfen: Rumpf läuft voll, Schütteln schöpft; leer = geschafft, voll = von vorn
- [x] iPhone: Bewegungs-/Lagesensor-Freigabe per Knopfdruck (`requestPermission`)
- [x] Ersatzbedienung ohne Sensor (Computer, abgelehnte Freigabe): Kompass per Finger drehen, Schöpfen per Tippen
- [x] Reine Hilfsfunktionen (Winkel, Kompasskurs, Schüttel-Erkennung, Knotenmuster) getestet
- [x] Alle drei im Minispiel-Tester und in der Aufgabenverteilung
- [x] `docs/MINISPIELE.md` ergänzt

## Dateien
src/shared/minigames.ts, src/shared/minigames.test.ts,
src/client/minigames/part3.tsx, src/client/minigames/sensors.ts,
src/client/minigames/index.tsx, docs/MINISPIELE.md
