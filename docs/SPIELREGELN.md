# Meuterei – Spielregeln (Entscheidungen aus dem Interview)

Jede Regel nennt, wann und von wem sie entschieden wurde.

## Tod eines Spielers (2026-12-05, Tobias)
- Getötet wird in echt: Ein Meuterer tippt das Opfer an der Schulter an, das
  Opfer legt sich hin.
- Das Opfer tippt sofort auf seinem Handy **"Ich bin tot"**. Ab dann ist es ein
  Geist: Nach einer Liegezeit kann es weiter Aufgaben erledigen, aber nicht mehr
  abstimmen oder Besprechungen einberufen (siehe Geister-Modus).
- Der Kapitän kann im Schiffsbauch Spieler nachträglich als tot markieren oder
  eine Fehlmeldung rückgängig machen.
- Weil die App sofort weiß, wer lebt, erkennt sie den Sieg der Meuterer
  (Meuterer ≥ lebende Mannschaft) selbst.

## Geister-Modus (2026-12-05, Tobias)
Ziel: Tote sollen nicht gelangweilt herumliegen.
- Wer "Ich bin tot" drückt (oder vom Kapitän unterwegs tot gesetzt wird), bleibt
  eine **einstellbare Liegezeit** als Leiche liegen (Einstellung "Liegezeit
  Tote", Standard 60 s, 0–900 s). Bis dahin sperrt die App Scannen und Aufgaben.
  Das ist Absicht: Während Leichen liegen, können die Meuterer in einer Runde
  mehrere Opfer erwischen. (Tobias)
- Nach der Liegezeit gibt das Handy ein **Signal** (Vibration und Hinweis). Der
  Geist steht leise auf und **spukt** weiter. (Tobias)
- Beginnt vorher eine Besprechung, ist die Leiche gefunden und die Liegezeit
  vorbei. (Ergänzung Claude)
- Als Geist erledigt er weiter seine Aufgaben (sie zählen für die Mannschaft),
  darf den Papagei finden und an der Ankerwinde helfen.
- Über Bord Gewählte und vom Sturm Gespülte spuken sofort.
- Geister **reden nicht, stimmen nicht ab**, berufen keine Besprechung ein,
  stopfen keine Lecks und müssen sich nicht vor dem Sturm retten.
- **Geister-Meuterer** können nicht mehr meucheln, aber weiter **Lecks schlagen**
  (gleicher Cooldown wie für Lebende). Tarn-Aufgaben brauchen sie nicht mehr.
- Geister sehen ihre eigene Rolle offen auf dem Bildschirm.

## Besprechung und Abstimmung im Schiffsbauch (2026-12-05, Tobias; neu gefasst in Ticket 023)
- **Alarm:** Wird eine Leiche gemeldet oder ein Notfall-Treffen einberufen,
  zeigen alle Handys den Alarm („Leiche gefunden!“ bzw. „Notfall-Treffen!“)
  **30 Sekunden** lang (einstellbar), der Ton wird so lange wiederholt.
- Jeder Lebende drückt im Schiffsbauch **„Bin im Meeting“**. Sind alle da,
  endet der Alarm sofort. Wer einberuft, gilt schon als da.
- **Diskussion:** Die App zeigt eine Übersicht aller Spieler und wer noch lebt.
  Diskutiert wird in echt, ohne Timer.
- **Abstimmung:** Irgendein Lebender drückt **„Abstimmen“**. Dann läuft ein
  **15-Sekunden-Timer** (einstellbar). Abgestimmt wird **geheim am eigenen
  Handy**: einen Verdächtigen oder „Enthalten“. Wer bis zum Ende nicht
  abstimmt, enthält sich.
- Über Bord geht nur, wer eine **absolute Mehrheit** hat: mehr als die Hälfte
  aller lebenden Spieler, Enthaltungen zählen mit. Sonst geht niemand über Bord.
- Danach zeigt die App, ob ein Meuterer oder Mannschaft erwischt wurde, und das
  Spiel geht weiter.
- Wer wen gewählt hat, bleibt geheim.
- Drückt jemand „Abstimmen“, ertönt auf allen Handys ein **Hinweiston**.
  (Tobias, Ticket 024)
- Geht jemand über Bord, füllt das Ergebnis den ganzen Bildschirm: großer Name
  und die Rolle in Rot (Meuterer) oder Blau (Mannschaft), 10 Sekunden lang.
  Danach steht die Rolle in der Spielerliste der Besprechungen. (Tobias, Ticket 024)

## Meuterer-Werkzeug und Rollen-Banner (2026-12-05, Tobias)
- Das Rollen-Banner ist verdeckt („Tippen, um deine Rolle zu sehen“). Erst
  aufgeklappt zeigt es die Rolle und beim Meuterer die Knöpfe „Gemeuchelt!“ und
  „Leck schlagen“.
- Jedes Banner hat links und rechts einen weißen senkrechten Strich. Beim
  Meuterer ist der **linke dunkler, solange das Entermesser abkühlt**, der
  **rechte, solange kein neues Leck geht**. So sieht er seine Abklingzeiten auch
  verdeckt, andere erkennen das mit einem schnellen Blick nicht.
- Meucheln und Leck schlagen gehen **direkt ab Spielbeginn**. Erst danach
  beginnt die Abklingzeit.
- **Langes Drücken** (knapp 1 s) auf das **verdeckte** Banner zählt wie
  „Gemeuchelt!“: Die Abklingzeit startet, das Handy vibriert nur ganz kurz. So
  muss der Meuterer das Banner zum Töten nicht aufdecken. Kühlt das Entermesser
  noch ab, zuckt das Handy nur einmal kurz. Bei der Mannschaft passiert beim
  langen Drücken nichts, das Banner klappt bei niemandem auf. (Tobias, Ticket 024)

## Gemeinsamer Aufgaben-Pool (2026-12-06, Tobias, Ticket 024)
- Die Aufgaben gehören der **ganzen Mannschaft**: Pool = „Aufgaben pro
  Spieler“ × Anzahl der Mannschaft. Wer wie viele davon erledigt, ist egal.
  Theoretisch könnte ein einziger Spieler alle schaffen.
- Jeder hat immer **eine aktuelle Aufgabe**. Ist sie erledigt, kommt die
  nächste offene aus dem Pool, möglichst eine, die gerade kein anderer hat, und
  möglichst in einem anderen Raum. (Claude)
- Haben ausnahmsweise zwei dieselbe Aufgabe und einer ist schneller, bekommt
  der andere sofort eine neue. (Claude)
- **Meuterer** bekommen Tarn-Aufgaben, die genauso aussehen, aber nicht
  zählen. Sie gibt es, solange die Mannschaft noch offene Aufgaben hat.

## Sonderereignisse (2026-12-05, Tobias: alle drei aus der Vorlage übernehmen)
- **Leck im Rumpf** (vorher Sabotage): Ein Meuterer löst es aus (mit Cooldown).
  Im Schiff hängen **zwei eigene Leck-QR-Codes**. Beide müssen innerhalb des
  Countdowns von lebenden Spielern gescannt werden. Gelingt das nicht, sinkt das
  Schiff und die Meuterer gewinnen. (Tobias, 2026-12-05)
- **Sturm – alle an Deck!** (vorher Sauerstoff-Alarm): kommt zufällig alle 3 bis
  8 Minuten. Jeder Lebende muss innerhalb des Countdowns einen Raum-QR-Code
  scannen, sonst geht er über Bord (stirbt, spukt sofort als Geist).
  Der Kapitän kann beim Anlegen **mehrere sichere Räume** festlegen. Dann zählt
  nur ein Scan in einem dieser Räume, sonst jeder Raum. Wer sich in Sicherheit
  gebracht hat, spielt normal weiter. (Tobias, Ticket 024)
- **Der Papagei** (vorher Kuscheltier): Ein echter Gegenstand mit eigenem
  QR-Code wird versteckt. Der Kapitän gibt beim Anlegen das **Suchgebiet** an:
  ganze Decks (Etagen) und/oder einzelne Räume. Alle sehen es im Spiel unter dem
  Fortschrittsbalken. (Tobias, Ticket 024) Ihn zu finden ist **Teil der Siegbedingung der
  Mannschaft**: Sie gewinnt durch Aufgaben nur, wenn alle Aufgaben erledigt
  **und** der Papagei gefunden ist. (Tobias, 2026-12-05)

## Töne und Vibration (2026-12-05)
- Alle Handys klingen und vibrieren bei Leck, Sturm, Besprechung, Beginn der Abstimmung, Über-Bord und Spielende.
- Während eines Lecks wiederholt sich der Ton, bis es gestopft ist. Der Alarm
  einer Besprechung wiederholt sich, bis alle da sind oder die Alarmzeit um ist.
  (Tobias, Ticket 023)
- Grundsatz (Tobias, 2026-12-05): Ein Handy macht nur Töne, die **alle** an Bord
  gleichzeitig hören dürfen. Ein Ton, den nur ein einzelnes Handy spielt, verrät im
  Haus, wo gerade etwas Geheimes passiert.
- Ein Mord macht darum **keinen** Ton, auch nicht beim Opfer. Das Opfer spürt
  höchstens ein kurzes, leises Vibrieren, der Meuterer bei „Gemeuchelt!“ ebenso.
  Auch das Ende der Liegezeit im Geister-Modus kommt nur als Vibration.
- Im Code legt `AUDIBLE` in `src/shared/feedback.ts` fest, welche Ereignisse klingen dürfen.

## Crew-Fortschrittsbalken (2026-12-05)
- Alle Spieler sehen oben im Spiel einen Balken mit dem Fortschritt der
  Mannschafts-Aufgaben (Prozent und Anzahl) und ob der Papagei gefunden ist.
  Tarn-Aufgaben der Meuterer zählen nicht. (Tobias)
- Der Kapitän stellt beim Anlegen ein, wann der Balken aktualisiert wird:
  **immer** (Standard, sofort nach jeder Aufgabe), **nur in Besprechungen**
  (zeigt den Stand beim letzten Treffen im Schiffsbauch) oder **geheim**
  (erst am Spielende). (Claude, nach dem Vorbild der Vorlage)

## Siegbedingungen
- **Mannschaft:** alle Aufgaben aus dem gemeinsamen Pool erledigt (auch von Geistern) und
  Papagei gefunden, **oder** alle Meuterer tot bzw. über Bord.
- **Meuterer:** so viele lebende Meuterer wie lebende Mannschaft, **oder** ein
  Leck wird nicht rechtzeitig gestopft.
- Der Kapitän kann das Spiel jederzeit für eine Seite beenden.
