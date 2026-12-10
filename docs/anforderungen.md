# Anforderungen (Stand 10.12.2026)

## Nutzer
- Trainer der Heimmannschaft zahlen die Schiris bar und lassen auf ihrem Handy quittieren. Schiris nutzen die App nicht selbst.
- Trainer sehen nur Heimspiele ihrer Mannschaften (mehrere Teams möglich). Anmeldung per E-Mail-Link ohne Passwort.
- Admin (z. B. Kassenwart) pflegt Gebührentabelle, Mannschaften und Trainer.

## Quittung
- Eine Quittung pro Spiel; beide Schiris darauf (Name, Lizenz-Nr., Spielleitungsgebühr, Fahrtkosten, Unterschrift).
- Nur ein Schiri: zweiter Block entfällt, Vorschlag = Allein-Satz.
- Gebühren nur als Vorschlag, immer änderbar; Abweichung markieren, Grund optional.
- easyVerein bekommt einen Beleg mit Gesamtbetrag, gebucht auf die Kategorie der Mannschaft (z. B. „SR-Kosten Herren 2“); Belegtext mit Team, Spielnummer, quittierendem Trainer.

## Quellen
- Spielplan: inoffizielle JSON-API von basketball-bund.net (`/rest/wam/liga/list`, `/rest/competition/spielplan/id/{ligaId}`), eigene Teams über Club-ID. Undokumentiert, kann sich ändern.
- Gebühren: BBV-Ausschreibung 2026/27 (Berliner Basketball Verband).
- easyVerein-API (v2.0/v3.0): Schlüssel unter Einstellungen → easyVerein API, eigene Admin-Gruppe mit minimalen Rechten; Token 30 Tage gültig → Backend mit automatischer Erneuerung. Offen: Beleg mit PDF-Anhang per API (Plan B: CSV-Import).

## Offen
- easyVerein: Tarif mit API? Wer erzeugt den Schlüssel? Kategorien je Mannschaft anlegen.
- Echte BBV-Gebührensätze.
- Club-ID der Weddinger Wiesel bei basketball-bund.net.
- Hosting für Backend und Oberfläche.
