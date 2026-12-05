# 017 – Versionierung für App und APK

Status: erledigt

## Ziel
Gewünscht von Tobias: ein Versionierungssystem, das auch die APK immer versioniert.
Entscheidung und Details: [ADR 0003](../adr/0003-versionierung.md).

## Akzeptanzkriterien
- [x] Eine Versionsquelle (`scripts/version.mjs`): Version aus package.json, Build = Commit-Anzahl
- [x] APK bekommt `versionCode`/`versionName` aus dieser Quelle
- [x] Jede gebaute APK als eigener Release `v<version>-b<build>`, dazu weiterhin `neueste`
- [x] Version auf der Startseite sichtbar
- [x] Server liefert `/api/version`, Android-App zeigt Hinweis bei neuerer Version
- [x] Feste Signatur über GitHub-Secrets, damit Updates ohne Deinstallieren gehen
- [x] Test für den Versionsvergleich

## Dateien
scripts/version.mjs, vite.config.ts, src/shared/version.ts (+Test), src/client/version.ts,
src/client/screens/Home.tsx, src/server/index.ts, android/app/build.gradle,
.github/workflows/apk.yml, .github/workflows/ci.yml, package.json
