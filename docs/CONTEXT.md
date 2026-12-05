# Meuterei – Kontext und Fachbegriffe

Meuterei ist ein Real-Life-Sozialdeduktionsspiel für den eigenen Haushalt (oder ein
Gemeindehaus). Die Spieler sind die Mannschaft eines Segelschiffs. Einige von ihnen
sind heimlich **Meuterer** und wollen das Schiff übernehmen. Die App ist der
Spielleiter in der Hosentasche: Sie verteilt Rollen, Aufgaben und Alarme und hält
fest, wer noch lebt.

Vorlage ist eine Base44-App ("Among Us: Real Life Edition"), die funktioniert hat,
aber zu langsam war.

## Begriffe

| Begriff | Bedeutung | Vorlage (Base44) |
|---|---|---|
| Mannschaft | Alle ehrlichen Spieler | Crewmates |
| Meuterer | Verräter, die heimlich "töten" | Imposter |
| Kapitän (Spielleiter) | Handy, das das Spiel anlegt und steuert | Admin |
| Schiff | Ort, an dem gespielt wird (Haus, Gemeindehaus) | Gebäude |
| Deck | Stockwerk | Stockwerk |
| Raum / Station | Raum mit aufgehängtem QR-Code | Raum |
| Aufgabe | Minispiel, das man nach dem Scannen des Raum-QR-Codes löst | Aufgabe |
| Schiffsbauch | Treffpunkt für Besprechungen und Abstimmungen | Besprechung |
| Sabotage | Alarm der Meuterer, den die Mannschaft rechtzeitig stoppen muss | Sabotage |

## Ablauf einer Runde (Stand der Vorlage)

1. Der Kapitän legt ein Spiel an: Name, Aufgaben pro Spieler, Anzahl Meuterer,
   Kill-Cooldown, Sabotage-Countdown, Sabotage-Cooldown, Sauerstoff-Alarme.
2. Er wählt das Schiff und deaktiviert Räume, die nicht verfügbar sind.
3. Lobby: Mitspieler treten per 6-stelligem Code oder QR-Code bei.
4. Ein Spieler wird als "Admin-Spieler" bestimmt; er markiert nach Treffen die Toten.
5. Spielstart: Jeder sieht seine Rolle und seine aktuelle Aufgabe (ein Raum).
6. Im Raum scannt man den QR-Code und löst ein Minispiel.
7. **Töten passiert in echt:** Ein Meuterer tippt das Opfer an der Schulter an,
   das Opfer legt sich hin.
8. Wer eine Leiche findet, drückt "Leiche gefunden". Jeder kann eine Besprechung
   einberufen. Alle treffen sich im Schiffsbauch.
9. Im Schiffsbauch werden die Toten in der App markiert und es wird abgestimmt
   (Ablauf: siehe SPIELREGELN.md, Besprechung und Abstimmung).
10. Die Mannschaft gewinnt, wenn alle Aufgaben erledigt oder alle Meuterer enttarnt
    sind. Die Meuterer gewinnen, wenn sie in der Überzahl sind oder eine Sabotage
    nicht gestoppt wird.

Zusätzlich in der Vorlage: ein verstecktes Kuscheltier, das gefunden werden kann,
und zufällige Sauerstoff-Alarme alle 3 bis 8 Minuten ("wer nicht scannt, stirbt").

## Minispiele der Vorlage (16)

Reaktionstest (50x tippen), Stabilisieren (10 s halten), Teamarbeit (QR-Code von
anderem Spieler scannen lassen), Sicherungen (10 Kabel verbinden), Code eingeben
(12 Stellen), Asteroiden (15 abschießen), Zahlen sortieren (1–20), Reflex-Test
(bei Grün tippen), Download (Balken stabilisieren), Mülltrennung, Schaltkreis
(Teile drehen), Memory, Farbspeicher (Kamera mit Farberkennung), Kochen (Rezept),
Batterie laden (bei 90 % stoppen), Systemdiagnose (3 QR-Codes scannen).

Für Meuterei werden sie auf Segelschiff-Themen umgestaltet (offen, siehe Interview).

## Beobachtete Schwäche der Vorlage

Der Abgleich zwischen den Handys dauert 5 bis 8 Sekunden (neue Spieler in der Lobby,
Spielstart). Ursache ist sehr wahrscheinlich Polling statt Echtzeit-Push.
