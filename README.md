# Meuterei ⚓

Ein Real-Life-Spiel für Haus, Gemeindehaus oder Zeltlager: Die Mannschaft
erledigt Aufgaben in echten Räumen, die Meuterer sabotieren und meucheln heimlich.
Wer an Bord führt Böses im Schilde?

- **Spielen im Browser / auf dem iPhone:** https://meuterei.printedwordclock.workers.dev
- **Android-App:** [neueste APK herunterladen](https://github.com/SmarterAlltag-CC/meuterei/releases/tag/neueste)

---

## Anleitung für den Kapitän

### 1. App installieren

**iPhone:** Die Adresse in **Safari** öffnen → Teilen-Knopf → **„Zum
Home-Bildschirm“**. Danach startet Meuterei wie eine normale App. Beim ersten
Scannen nach dem Kamera-Zugriff fragen lassen und erlauben.

**Android:** Auf dem Handy die [APK](https://github.com/SmarterAlltag-CC/meuterei/releases/tag/neueste)
öffnen und installieren. Beim ersten Mal fragt Android, ob Installationen aus
dieser Quelle erlaubt sind. Das einmal bestätigen. Alternativ geht auch auf
Android die Web-Adresse in Chrome → Menü → „Zum Startbildschirm hinzufügen“.

**Updates (Android):** Die installierte Version steht unten auf der Startseite
(z. B. `1.0.0-b42`). Gibt es eine neuere, zeigt die App einen Hinweis mit
Download-Link. Die neue APK einfach drüber installieren. Ältere Versionen liegen
unter [Releases](https://github.com/SmarterAlltag-CC/meuterei/releases).

### 2. Schiff anlegen (einmalig)

1. **Schiffe verwalten** → Namen eingeben (z. B. „Unser Haus“) → **Anlegen**.
2. Decks (Stockwerke) und Räume hinzufügen → **Speichern**.
3. **QR-Codes drucken**. Auf dem Bogen sind:
   - ein Code pro Raum → in den jeweiligen Raum hängen,
   - **Leck A** und **Leck B** → an zwei weit entfernte Stellen hängen,
   - **🦜 Papagei** → an einen Gegenstand kleben, den ihr vor jedem Spiel versteckt.

   Am Handy klappt Drucken oft nicht. Dann **PDF teilen** (z. B. per WhatsApp an
   jemanden mit Drucker) oder **PDF herunterladen** und das PDF ausdrucken.

### 3. Spiel starten

1. **Neues Spiel anlegen** → deinen Namen eingeben, Schiff wählen, Räume
   abwählen, die heute nicht mitspielen, Regeln einstellen. Dazu angeben, wo
   ungefähr der Papagei versteckt ist (ganze Decks oder einzelne Räume) und
   welche Räume beim Sturm sicher sind → **Spiel anlegen**.
2. Die anderen scannen den Beitritts-QR-Code auf deinem Handy (oder tippen den
   Code ein).
3. Wenn alle an Bord sind (mindestens 3): **Leinen los!**

### 4. So wird gespielt

- Jeder tippt auf das verdeckte Feld, um heimlich seine Rolle zu sehen.
- **Mannschaft:** zum angezeigten Raum gehen, dort den QR-Code scannen, Minispiel
  lösen. Danach kommt sofort die nächste Aufgabe. Die Aufgaben gehören der
  ganzen Mannschaft, wer sie erledigt, ist egal. Nebenbei den Papagei im
  angezeigten Suchgebiet suchen.
- **Meuterer:** Das Werkzeug steckt im verdeckten Rollen-Feld. Opfer an der
  Schulter antippen, dann **„Gemeuchelt!“** drücken (startet die Wartezeit).
  Unauffälliger: **lange auf das verdeckte Rollen-Feld drücken**, das zählt
  genauso. Tarn-Aufgaben sehen aus wie echte, zählen aber nicht. Mit
  **„Leck schlagen“** einen Alarm auslösen. Beides geht sofort ab Spielbeginn.
  Tipp: Ist der weiße Strich links am Rollen-Feld dunkler, kühlt das
  Entermesser noch ab; rechts dunkler heißt, noch kein neues Leck.
- **Opfer** legen sich hin und drücken **„Ich bin tot“**. Sie bleiben still
  liegen, bis das Handy nach der eingestellten Liegezeit ein Signal gibt (oder
  eine Besprechung beginnt). Danach spuken sie als **Geist**
  weiter: Aufgaben machen (zählen für die Mannschaft), Geister-Meuterer dürfen
  Lecks schlagen. Geister reden nicht und stimmen nicht ab.
- Wer eine Leiche findet, drückt **„Leiche gefunden“**. Alle Handys schlagen
  30 Sekunden Alarm. Alle gehen in den **Schiffsbauch** und drücken dort
  **„Bin im Meeting“**. Dann zeigt die App, wer noch lebt, und ihr diskutiert.
  Wer bereit ist, drückt **„Abstimmen“** (alle Handys geben einen Hinweiston):
  15 Sekunden geheim am Handy abstimmen.
  Über Bord geht nur, wer mehr als die Hälfte aller Stimmen bekommt
  (nicht abgestimmt = Enthaltung).
- **Leck:** Beide Leck-Codes müssen rechtzeitig gescannt werden, sonst sinkt das
  Schiff.
- **Sturm** (zufällig alle 3–8 Minuten): Jeder Lebende muss schnell in einen
  sicheren Raum und dort den Raum-Code scannen (sind keine sicheren Räume
  festgelegt, zählt jeder Raum), sonst geht er über Bord. Wer sicher ist, spielt
  normal weiter.
- Als Kapitän kannst du unter **Kapitäns-Werkzeug** Tote korrigieren oder das
  Spiel beenden. Rollen siehst du dabei nicht.

### Wer gewinnt?

- **Mannschaft:** alle Aufgaben erledigt **und** Papagei gefunden, oder alle
  Meuterer über Bord.
- **Meuterer:** genauso viele Meuterer wie Mannschaft am Leben, oder ein Leck
  wird nicht gestopft.

Die ausführlichen Regeln stehen in [docs/SPIELREGELN.md](docs/SPIELREGELN.md).

---

## Für Entwickler

```bash
npm install
npm run build && npm run dev   # Server + App auf http://127.0.0.1:8787
npm test                       # Spiellogik
npm run smoke                  # komplette Runde gegen den laufenden Server
```

Testbots: `scripts/testbots.js` in der Browser-Konsole der Meuterei-Seite
einfügen, dann `startBots('<CODE>', 10)`. Gesteuert wird über `window.bots`
(`status()`, `log()`, `auto`, `dead/report/emergency/leak(name)`).

Überblick: [docs/SPEC.md](docs/SPEC.md) · Tickets: [docs/tickets/](docs/tickets/) ·
Entscheidungen: [docs/adr/](docs/adr/)

Veröffentlicht wird automatisch per GitHub Action auf Cloudflare, sobald die
Secrets `CLOUDFLARE_API_TOKEN` und `CLOUDFLARE_ACCOUNT_ID` gesetzt sind. Die
Android-APK baut eine zweite Action; die Server-Adresse steht in
`.github/workflows/apk.yml` (überschreibbar mit der Repo-Variable `MEUTEREI_URL`).
