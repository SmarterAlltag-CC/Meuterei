# 016 – QR-Codes als PDF herunterladen und teilen

Status: erledigt

## Ziel
Drucken direkt aus dem Browser klappt am Handy oft nicht. Der QR-Bogen eines
Schiffs soll deshalb als PDF erzeugt werden, das man herunterladen oder per
WhatsApp, Mail usw. teilen und dann woanders ausdrucken kann.

## Akzeptanzkriterien
- [x] PDF im A4-Format, 6 Karten pro Seite (alle Räume, Leck A, Leck B, Papagei), mit Text-Code
- [x] Knopf „PDF teilen“ öffnet das Teilen-Menü des Handys (iPhone-PWA, Android-Browser, Android-App)
- [x] Knopf „PDF herunterladen“ (Android-App: Ordner „Dokumente“)
- [x] Ohne Teilen-Menü (z. B. Desktop) wird das PDF stattdessen heruntergeladen
- [x] „Direkt drucken“ bleibt im Browser als dritte Möglichkeit (in der Android-App ausgeblendet, dort tut es nichts)

## Umsetzung
Jede Karte wird auf ein Canvas gezeichnet und als Bild in ein jsPDF-Dokument
gelegt (Umlaute und Emoji ohne eingebettete Schriften). In der Android-App
schreiben `@capacitor/filesystem` und `@capacitor/share` die Datei und öffnen
das Teilen-Menü, im Browser die Web Share API.

## Dateien
src/client/qrpdf.ts, src/client/screens/Ships.tsx, android/app/src/main/AndroidManifest.xml
