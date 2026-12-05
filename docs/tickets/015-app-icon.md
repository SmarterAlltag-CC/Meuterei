# 015 – App-Icon

Status: erledigt

## Ziel
Eigenes, schönes App-Icon im Segelschiff-Look für iPhone (PWA) und Android (APK):
Dreimaster bei Nacht, Totenkopf mit rotem Auge auf dem Hauptsegel (der Verräter an Bord),
Mond, Wellen. Farben aus `src/client/styles.css`.

## Akzeptanzkriterien
- [x] Vorlage als SVG in `assets/icon/meuterei-icon.svg` (vollflächig, Motiv in der sicheren Zone für runde/adaptive Masken)
- [x] PWA: `icon.svg`, `icon-192.png`, `icon-512.png` (maskable), `apple-touch-icon.png` (180 px)
- [x] Android: `ic_launcher`, `ic_launcher_round`, `ic_launcher_foreground` in allen Dichten, Hintergrundfarbe `#0B1A2B`
- [x] Startbildschirm (Splash) zeigt das neue Icon
- [x] Service-Worker-Cache hochgezählt, damit das neue Icon geladen wird

## Hinweis
Auf dem iPhone übernimmt ein bereits installiertes Lesezeichen das neue Icon erst,
wenn man es vom Home-Bildschirm löscht und neu hinzufügt.

## Dateien
assets/icon/, assets/icon-only.png, assets/splash.png, src/client/public/, src/client/index.html,
android/app/src/main/res/
