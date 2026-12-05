# 023 – Neuer Besprechungs-Ablauf und Meuterer-Werkzeug im Rollen-Banner

Status: erledigt

## Ziel
Gewünscht von Tobias (2026-12-05):
- Leiche gefunden oder Notfall-Treffen: Alarm 30 s lang, Ton wird so lange
  wiederholt. Knopf „Bin im Meeting“; haben ihn alle gedrückt, endet der Alarm
  vorzeitig.
- Danach Übersicht aller Spieler (wer lebt). In echt diskutieren, dann drückt
  irgendwer „Abstimmen“: 15-s-Timer. Wer nicht abstimmt, enthält sich.
- Über Bord nur bei absoluter Mehrheit (mehr Stimmen als alle anderen Stimmen
  und Enthaltungen zusammen). Danach Anzeige, ob es ein Meuterer war.
- Meuterer-Werkzeug klappt mit dem Banner „Tippen, um deine Rolle zu sehen“ auf.
- Alle haben links und rechts am Banner einen weißen Strich. Beim Meuterer ist
  der linke dunkler, solange das Entermesser abkühlt, der rechte, solange kein
  Leck geht.
- Leck und Meucheln gehen direkt ab Spielbeginn, erst danach Abklingzeit.
- Während eines Lecks wird der Ton dauerhaft wiederholt, bis es gestopft ist.

## Umsetzung
- `src/shared/types.ts`: `Meeting.stage` (`gather` → `discuss` → `vote`),
  `gatherEndsAt`, `voteEndsAt`, `present`; Nachrichten `inMeeting`, `startVote`.
  Einstellungen `gatherSeconds` (Std. 30) und `voteSeconds` (Std. 15) statt
  `discussionSeconds`.
- `src/shared/game.ts`: `arriveAtMeeting`, `startVote`, absolute Mehrheit in
  `finishMeeting`, Timer in `tick`/`nextDeadline`, Start ohne Abklingzeit.
- `src/shared/feedback.ts`: `loopingSound()` sagt, welcher Alarm gerade
  wiederholt wird; `src/client/screens/Game.tsx` spielt ihn im Takt `LOOP_MS`
  (nur Ton, die Vibration kommt einmal).
- `Game.tsx`: `RoleBanner` mit Rand-Strichen und `MutineerTools`, neuer
  `Meeting`-Bildschirm.
- `scripts/smoke.mjs` an den neuen Ablauf angepasst.

## Entscheidungen (Claude)
- Der Alarm zeigt je nach Anlass „Leiche gefunden!“ oder „Notfall-Treffen!“,
  Ablauf ist gleich.
- Wer die Besprechung einberuft, gilt schon als „im Meeting“. Geister müssen
  „Bin im Meeting“ nicht drücken.
- Nur Lebende können „Abstimmen“ drücken (mit Rückfrage, weil es für alle startet).
- Der Kapitän kann die Besprechung weiter jederzeit beenden.
- Gespeicherte alte Einstellungen mit 60 s Abstimmzeit werden auf 15 s zurückgesetzt.

## Haken
- [x] Tests in `game.test.ts` und `feedback.test.ts`
- [x] `npm test`, `npm run typecheck`, `npm run build`
- [x] Rauchtest gegen `wrangler dev`
