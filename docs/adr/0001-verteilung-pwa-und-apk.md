# ADR 0001: Verteilung als Web-App (iPhone) und APK (Android)

Status: angenommen (2026-12-05, Entscheidung Tobias)

## Kontext
Die App soll ohne App Stores auf die Handys kommen. iOS erlaubt das Installieren
eigener Apps nur über ein bezahltes Apple-Developer-Konto (TestFlight, 99 €/Jahr)
oder über Xcode mit Neuinstallation alle 7 Tage.

Die Langsamkeit der Base44-Vorlage lag am Abgleich zwischen den Handys (Polling,
5–8 s Verzögerung), nicht an der Darstellung.

## Entscheidung
- Eine einzige Web-Codebasis.
- **iPhone:** installierbare Web-App (PWA), "Zum Home-Bildschirm" in Safari.
- **Android:** dieselbe Web-App, mit Capacitor als APK verpackt (direkt installierbar).
  Die PWA funktioniert auf Android ebenfalls.

## Folgen
- Kosten: keine. Kein Apple-Konto nötig.
- Kamera (QR-Scan) läuft auf iOS im Browser über getUserMedia; das geht in Safari-PWAs.
- Push-Benachrichtigungen bei geschlossener App sind auf iOS nur eingeschränkt
  möglich; im Spiel ist die App ohnehin offen.
- TestFlight kann später ergänzt werden (Capacitor kann auch iOS bauen).
