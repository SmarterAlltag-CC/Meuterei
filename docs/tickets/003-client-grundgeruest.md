# 003 – Client-Grundgerüst, Start und Beitreten

Status: in Arbeit

## Ziel
Preact-App mit Navigation, Stil im Segelschiff-Look, Verbindung zum Server.

## Akzeptanzkriterien
- [ ] Startseite: Code eingeben, QR-Beitritt, Spiel anlegen, Schiffe, Tester, „Zurück an Bord“
- [ ] Beitreten per Code, per `?join=`-Link und per Kamera
- [ ] WebSocket verbindet automatisch neu (auch nach App-Wechsel)
- [ ] QR-Scanner mit BarcodeDetector bzw. jsQR, Handeingabe als Rückfall

## Dateien
src/client/main.tsx, api.ts, ui.tsx, styles.css, screens/Home.tsx, screens/Join.tsx
