# 020 – Soundeffekte und Vibration

Status: erledigt

## Ziel
Gewünscht von Tobias: Bei Sabotage, Besprechung und Tod soll das Handy klingen und
vibrieren, damit man es auch mit dem Handy in der Tasche merkt. Schiffs-Stil, für
PWA (iPhone) und Android-APK. Nur selbst erzeugte Klänge.

## Entscheidungen
- Klänge werden live mit der Web Audio API synthetisiert (Schiffsglocke, Horn und
  Blubbern, Donner und Wind, Platscher, Fanfare). Keine Audiodateien, keine Lizenzfragen.
- Ereignisse erkennt die reine Funktion `feedbackEvents(vorher, nachher)` in
  `src/shared/feedback.ts` aus zwei Spielersichten.
- Fremde Tode lösen keinen Ton aus, nur der eigene (siehe SPIELREGELN.md).
  „Gemeuchelt!“ beim Meuterer vibriert nur kurz, ohne Ton.
- Gesperrtes Handy = schlafende App. Darum hält ein Wake Lock während des Spiels
  den Bildschirm an (abschaltbar).
- iPhone kann `navigator.vibrate` nicht. Dort gibt es Haptik nur über den
  Schalter-Trick von Safari 18 und meist nur beim eigenen Tippen; Alarme kommen als Ton.
  Der Ton spielt auf dem iPhone auch bei Lautlos-Schalter (`audioSession` = playback).

## Akzeptanzkriterien
- [x] Ton + Vibration bei Leck, Leck gestopft, Sturm, Leiche gefunden, Notfall-Treffen,
      eigenem Tod, Über-Bord, Sieg und Niederlage
- [x] Ereigniserkennung rein und getestet (`src/shared/feedback.test.ts`)
- [x] Einstellungen im Spiel (🔊 oben rechts): Ton, Vibration, Bildschirm anlassen,
      Klänge probehören; gespeichert im Gerät
- [x] Vorhandene Vibrationen (Toasts, Minispiele, Ende der Liegezeit im Geister-Modus) respektieren die Einstellung; das Liegezeit-Ende bleibt bewusst ohne Ton
- [x] Android-APK: Berechtigung VIBRATE war schon gesetzt

## Dateien
src/shared/feedback.ts (+Test), src/client/sound.ts, src/client/SoundSettings.tsx,
src/client/screens/Game.tsx, src/client/main.tsx, src/client/ui.tsx,
src/client/minigames/part1.tsx, src/client/minigames/part2.tsx
