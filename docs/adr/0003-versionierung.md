# ADR 0003: Versionierung von Web-App und APK

Status: angenommen (2026-12-05, Wunsch Tobias: "die APK immer versionieren")

## Kontext
Bisher hatte jede APK `versionCode 1` / `versionName 1.0` und wurde mit einem
Wegwerf-Debug-Schlüssel der GitHub-Action signiert. Android hält dann jede neue
APK für eine fremde App: Updates gingen nur nach Deinstallieren, und man sah nicht,
welche Version auf einem Handy läuft.

## Entscheidung
- **Eine Quelle:** `scripts/version.mjs` liefert `version` (aus `package.json`,
  von Hand hochgezählt), `build` (Anzahl der Commits, steigt mit jedem Commit auf
  main) und `commit` (kurzer Hash). Anzeige: `1.0.0-b42`.
- **Web-App:** Vite baut die Version ein (`__APP_VERSION__`) und legt
  `version.json` in `dist/`. Der Server gibt sie unter `/api/version` (mit CORS) aus.
  Die Startseite zeigt die Version unten an.
- **APK:** `versionCode = build`, `versionName = 1.0.0-b42`. Die Action legt pro
  Build einen dauerhaften Release `v1.0.0-b42` an und aktualisiert zusätzlich
  den festen Release `neueste` (Link im README bleibt gleich).
- **Update-Hinweis:** Die Android-App fragt beim Start `/api/version` ab. Ist der
  Server neuer, erscheint ein Hinweis mit Download-Link.
- **Feste Signatur:** Ein eigener Schlüssel (`meuterei.keystore`) liegt nur als
  GitHub-Secrets `ANDROID_KEYSTORE_BASE64` und `ANDROID_KEYSTORE_PASSWORD` vor,
  nicht im Repo. Fehlen die Secrets, baut die Action trotzdem (mit Warnung),
  Updates über eine alte Version gehen dann aber nicht.

## Folgen
- Einmalig: Wer die alte APK (Wegwerf-Schlüssel) hat, muss sie einmal deinstallieren.
  Danach installieren sich neue APKs einfach drüber.
- Größere Änderungen: `npm run version:minor` (bzw. `:patch`, `:major`) und committen.
- Checkout in den Actions braucht `fetch-depth: 0`, sonst wäre die Build-Nummer 1.
