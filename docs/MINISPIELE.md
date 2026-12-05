# Minispiele (2026-12-05, Tobias: alle 16 aus der Vorlage im Segelschiff-Look, dazu 3 neue)

Die Mechanik bleibt wie in der Base44-Vorlage, nur Thema, Texte und Grafik
wechseln aufs Segelschiff. Namen sind Vorschläge und können sich noch ändern.

| # | Vorlage | Meuterei | Mechanik |
|---|---|---|---|
| 1 | Reaktionstest | Lenzpumpe | 50x tippen, um Wasser aus dem Rumpf zu pumpen |
| 2 | Stabilisieren | Ruder halten | 10 s gedrückt halten, Kurs im Sturm halten |
| 3 | Teamarbeit | Ankerwinde | QR-Code eines anderen Spielers scannen lassen (zu zweit) |
| 4 | Sicherungen | Taue spleißen | 10 Taue den richtigen Klampen zuordnen |
| 5 | Code eingeben | Schatzkiste | 12-stelligen Code am Schloss eingeben |
| 6 | Asteroiden | Kraken abwehren | 15 Tentakel mit der Kanone treffen |
| 7 | Zahlen sortieren | Ladeliste | Fässer 1–20 der Reihe nach verladen |
| 8 | Reflex-Test | Ausguck | Tippen, sobald Land in Sicht ist (grün) |
| 9 | Download | Segel trimmen | Balken im Wind stabil halten |
| 10 | Mülltrennung | Ladung sortieren | Rum, Pulver, Proviant in die richtigen Kisten |
| 11 | Schaltkreis | Seekarte | Kartenteile drehen, bis der Kurs durchgeht |
| 12 | Mini Memory | Flaggen-Memory | Paare von Signalflaggen finden |
| 13 | Farbspeicher | Signalflaggen | Echte Kamera: Gegenstand in gefragter Farbe zeigen |
| 14 | Smudge kochen | Smutje | Rezept in der Kombüse zubereiten |
| 15 | Batterie laden | Kanone laden | Pulver einfüllen, bei 90 % stoppen |
| 16 | Systemdiagnose | Schiffsinspektion | 3 Raum-QR-Codes nacheinander scannen |

## Neue Schiffs-Minispiele (2026-12-05, Tobias, Ticket 021)

Gibt es in der Vorlage nicht, nur auf dem Segelschiff. Sie werden wie alle
anderen zufällig als Aufgaben verteilt.

| # | Meuterei | Mechanik | Sensor |
|---|---|---|---|
| 17 | Knoten binden | Seil nach der Anleitung des Bootsmanns über bzw. unter sechs Pfosten führen; ein Fehler und der Knoten rutscht auf (von vorn) | – |
| 18 | Kompass ausrichten | Handy flach halten und sich drehen, bis der Bug auf den Kurs zeigt (±12°, 2 s halten), 2 Kurse nacheinander | Kompass |
| 19 | Wasser schöpfen | Rumpf läuft stetig voll (7 %/s), jedes Schütteln schöpft 5 %; leer = geschafft, voll = zurück auf 60 % | Bewegungssensor |

Sensoren:
- **iPhone/iPad:** Safari gibt Lage- und Bewegungsdaten erst nach Freigabe
  heraus, und die darf nur aus einem Knopfdruck heraus angefragt werden. Darum
  starten Kompass und Schöpfen mit einem Knopf ("Kompass starten",
  "Schöpfen beginnen"), der die Freigabe anfragt. Der Kompasskurs kommt dort aus
  `webkitCompassHeading`.
- **Android (APK und Browser):** keine Freigabe nötig; der Kompass nutzt
  `deviceorientationabsolute`.
- **Ersatzbedienung:** Ohne Sensor, ohne Freigabe oder wenn nach 2–2,5 s keine
  Daten kommen (z. B. am Computer im Minispiel-Tester), wechselt das Spiel
  selbst: Kompassrose mit dem Finger drehen bzw. durch Tippen schöpfen. Beide
  Ersatzwege gibt es auch als eigenen Knopf.
