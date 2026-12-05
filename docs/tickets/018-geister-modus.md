# 018 – Geister-Modus

Status: erledigt

## Ziel
Gewünscht von Tobias (2026-12-05): Tote sollen nicht gelangweilt herumliegen.
Als Geist lösen sie weiter Aufgaben, stimmen aber nicht ab. Regeln:
[SPIELREGELN.md](../SPIELREGELN.md#geister-modus-2026-12-05-tobias).

## Akzeptanzkriterien
- [x] Wer sich tot meldet (oder vom Kapitän tot gesetzt wird), bleibt als Leiche
      liegen, bis die nächste Besprechung beginnt. Solange sperrt die App Scannen
      und Aufgaben.
- [x] Ab der nächsten Besprechung spukt der Geist: Aufgaben, Papagei suchen,
      Ankerwinde helfen. Über Bord Gewählte und vom Sturm Gespülte sind sofort Geister.
- [x] Geister stimmen nicht ab, berufen keine Besprechung ein, stopfen keine
      Lecks und müssen sich nicht vor dem Sturm retten (wie bisher).
- [x] Geister-Meuterer können nicht mehr meucheln, aber weiter Lecks schlagen.
- [x] Geister sehen ihre Rolle offen und einen eigenen Geister-Bildschirm.
- [x] Tests in `game.test.ts`.

## Dateien
src/shared/types.ts, src/shared/game.ts, src/shared/game.test.ts,
src/client/screens/Game.tsx, docs/SPIELREGELN.md
