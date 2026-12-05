# Arbeitsweise in diesem Repo

- Zuerst `docs/SPEC.md` lesen, dann das aktuelle Ticket in `docs/tickets/`.
  Nicht das ganze Repo einlesen, nur die Dateien, die das Ticket nennt.
- Ein Ticket nach dem anderen. Am Ende: Haken setzen, Status `erledigt`,
  Status in `docs/tickets/README.md` nachziehen, committen, pushen.
- Neue Regel- oder Architekturentscheidungen gehören in `docs/SPIELREGELN.md`
  bzw. ein neues ADR in `docs/adr/`.
- Spiellogik bleibt rein in `src/shared/game.ts` und wird dort getestet.
- Sprache: UI-Texte, Doku und Commit-Nachrichten auf Deutsch.
- Befehle: `npm test`, `npm run typecheck`, `npm run build`, `npm run dev`.
