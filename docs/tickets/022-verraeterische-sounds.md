# 022 – Verräterische Töne stummschalten

Status: erledigt

## Ziel
Gewünscht von Tobias: Wenn jemand stirbt, darf sein Handy keinen Ton machen, sonst
hören das die anderen. Generell dürfen nur Töne kommen, die alle hören dürfen.

## Entscheidungen
- `AUDIBLE` in `src/shared/feedback.ts` legt je Ereignis fest, ob es klingen darf.
  Hörbar sind nur Ereignisse, die alle Handys gleichzeitig bekommen: Leck, Leck
  gestopft, Sturm, Besprechungen, Über Bord, Spielende.
- Eigener Tod („Ich bin tot“ oder „Gemeuchelt!“ durch den Meuterer): kein Klang mehr,
  nur kurzes Vibrieren (40 ms dreimal) statt eines langen Brummens.
- Der Todesklang ist entfernt und nicht mehr beim Probehören dabei.
- Vibrationen bleiben (Toasts, Minispiele, Geist-Signal); sie sind kein Ton.

## Akzeptanzkriterien
- [x] Eigener Tod spielt keinen Ton, auch bei eingeschaltetem Ton
- [x] Test: hörbare Ereignisse sind für Crew, Meuterer, Geist und Opfer gleich
- [x] SPIELREGELN.md: Grundsatz „nur Töne, die alle hören dürfen“

## Dateien
src/shared/feedback.ts (+Test), src/client/sound.ts, docs/SPIELREGELN.md
