# 003 – Client-Grundgerüst, Start und Beitreten

Status: erledigt

## Ziel
Preact-App mit Navigation, Stil im Segelschiff-Look, Verbindung zum Server.

## Akzeptanzkriterien
- [x] Startseite: Code eingeben, QR-Beitritt, Spiel anlegen, Schiffe, Tester, „Zurück an Bord“
- [x] Beitreten per Code, per `?join=`-Link und per Kamera
- [x] WebSocket verbindet automatisch neu (auch nach App-Wechsel)
- [x] QR-Scanner mit BarcodeDetector bzw. jsQR, Handeingabe als Rückfall

## Dateien
src/client/main.tsx, api.ts, ui.tsx, styles.css, screens/Home.tsx, screens/Join.tsx
