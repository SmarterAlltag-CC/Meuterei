# 024 – Aufgaben-Pool, Meucheln per langem Druck, Papagei-Suchgebiet, sichere Sturm-Räume

Status: erledigt

## Ziel
Gewünscht von Tobias (2026-12-06):
- Die Aufgaben eines Spiels gelten für alle Spieler gemeinsam. Theoretisch
  könnte ein Spieler alle machen. Erledigte Aufgaben der Meuterer zählen nicht,
  sehen aber genauso aus, damit sie faken können.
- Langes Drücken auf das verdeckte Rollen-Banner = Kill, die Abklingzeit startet.
- Beim Papagei mehrere Räume oder eine Etage als Suchgebiet angeben.
- Hinweiston beim Start der Abstimmung. Über Bord: wer und welche Rolle,
  visuell deutlicher.
- Sturm: mehrere sichere Räume. Wer nicht sicher ist, stirbt, die anderen
  spielen normal weiter.

## Umsetzung
- `src/shared/types.ts`: `PoolTask`, `GameState.taskPool`, `Task.pool`/`taken`,
  `Room.deck`, Einstellungen `parrotArea` (Namen) und `stormSafeRooms` (Raum-IDs).
- `src/shared/game.ts`: `assignTasks` legt den Pool an, `giveNextTask` und
  `finishTask` verteilen und verbuchen. Sturm-Scan prüft sichere Räume.
  Rolle von Über-Bord-Gegangenen ist für alle sichtbar.
- `src/shared/feedback.ts`: Ereignis `voteStart` (hörbar), Klang in `sound.ts`.
- `Game.tsx`: langes Drücken im `RoleBanner`, Suchgebiet im Fortschrittsbalken,
  sichere Räume im Sturm-Alarm, neues `ResultOverlay`.
- `CreateGame.tsx`: Karten „Wo ist der Papagei versteckt?“ und „Sichere Räume
  beim Sturm“ (je Schiff gemerkt).
- Server gibt den Deck-Namen der Räume ans Spiel weiter.

## Entscheidungen (Claude)
- Poolgröße = Aufgaben pro Spieler × Mannschaft (wie bisher die Summe).
- Neue Aufgabe möglichst eine, die gerade kein anderer hat, möglichst anderer Raum.
- Langes Drücken = 0,8 s, nur auf dem verdeckten Banner. Bei der Mannschaft
  passiert nichts, auch dort klappt das Banner danach nicht auf.
- Papagei-Suchgebiet wird als Text (Deck- oder Raumnamen) gespeichert und nicht
  zwischen Spielen gemerkt, weil der Papagei jedes Mal woanders steckt.
- Scan in einem unsicheren Raum während des Sturms: Hinweis mit den sicheren
  Räumen, keine Aufgabe startet.
- Ergebnis-Anzeige 10 s statt 8 s.

## Haken
- [x] Tests in `game.test.ts` und `feedback.test.ts`
- [x] `npm test`, `npm run typecheck`, `npm run build`
- [x] Rauchtest gegen `wrangler dev`, Screenshot Über-Bord-Anzeige
