# Anforderungen (Stand 10.12.2026)

## Nutzer
- Trainer der Heimmannschaft zahlen die Schiris bar und lassen auf ihrem Handy quittieren. Schiris nutzen die App nicht selbst.
- Trainer sehen nur Heimspiele ihrer Mannschaften (mehrere Teams möglich).
- Admin (z. B. Kassenwart) pflegt Gebührentabelle, Mannschaften und Trainer.

## Quittung
- Eine Quittung pro Spiel; beide Schiris darauf (Name, Lizenz-Nr., Spielleitungsgebühr, Fahrtkosten, Unterschrift).
- Nur ein Schiri: zweiter Block entfällt, Vorschlag = Allein-Satz.
- Gebühren nur als Vorschlag, immer änderbar; Abweichung markieren, Grund optional.
- easyVerein bekommt einen Beleg mit Gesamtbetrag, gebucht auf die Kategorie der Mannschaft (z. B. „SR-Kosten Herren 2“); Belegtext mit Team, Spielnummer, quittierendem Trainer.

## Quellen
- Spielplan: kommt aus dem Repo `wiesel-spielplan` (Verein 1588), das täglich alle Spiele von basketball-bund.net holt und als `spiele.json` auf GitHub Pages veröffentlicht. Die SR-App leitet daraus Mannschaften (mit Ligen) und Heimspiele ab – kein eigener Import nötig.
- Trainer: aus dem Control Panel (CP) der Website, Team-API `wiesel/v1/teams?aktiv=1` (Feld `trainer`, nur Namen). Ein Trainer mit mehreren Teams wird zusammengefasst; Vertretungen kann der Admin in der App ergänzen.
- Gebühren je Gebührenklasse (Regionalliga, Erwachsene Oberliga/sonstige, Jugend Oberliga/sonstige, Mini); Klasse aus dem Liganamen.
- Gebühren: BBV-Ausschreibung 2026/27 (Berliner Basketball Verband).
- easyVerein-API (v2.0/v3.0): Schlüssel unter Einstellungen → easyVerein API, eigene Admin-Gruppe mit minimalen Rechten; Token 30 Tage gültig → Backend mit automatischer Erneuerung. Offen: Beleg mit PDF-Anhang per API (Plan B: CSV-Import).

## Plan & Architektur (Entscheidung 10.12.2026)
- **Datenbank: Firestore (Firebase).** Gemeinsame Daten für alle Geräte: Gebühren, Mannschaften, Trainer, Heimspiele, Quittungen.
- **Login: zwei zentrale Passwörter** (Entscheidung 11.12.2026), keine E-Mails:
  - Trainer-Passwort für alle Trainer; danach wählt man seinen Namen (aus dem CP). An diese Person geht die Erstattung, der Name steht auf der Quittung. Passwort wechselt zur neuen Saison.
  - Admin-Passwort (Kassenwart + Projektleitung): Gebühren, Teams, Quittungen löschen, Unterschriften sehen.
  - Technisch: zwei feste Firebase-Auth-Konten (E-Mail/Passwort), in der App wird nur das Passwort eingegeben.
  - Begründung: Erstattung geht an den genannten Trainer, pro Spiel nur eine Quittung, nur echte Heimspiele, Abweichungen markiert – Missbrauch bringt niemandem etwas. Schutzbedarf vor allem Datenschutz der Schiri-Daten.
- **Zugriffsregeln: Firestore Security Rules.** Trainer-Konto: Quittungen anlegen und ändern (bis zur Übertragung an easyVerein), nicht löschen, Unterschriften nicht lesen. Admin-Konto: alles.
- **Quittung ändern:** Lizenz-Nr. und Grund frei korrigierbar. Ändern sich Name oder Betrag eines Schiris, fällt seine Unterschrift weg und er muss neu unterschreiben (es bleibt eine Quittung pro Spiel). Nach der Übertragung an easyVerein ändert nur noch der Admin.
- **Freigabe:** Quittungen gehen nicht automatisch an easyVerein. Der Kassenwart prüft sie in der App und gibt sie frei (einzeln an der Quittung oder alle offenen unter Zugänge). Buchungskonto je Team ist optional.
- **Serverlogik: Cloud Functions** für easyVerein (Beleg anlegen, Token-Erneuerung). API-Schlüssel nur in Secret Manager. Hinweis: Cloud Functions brauchen den Blaze-Tarif (nutzungsbasiert, bei Vereinsgröße voraussichtlich im Freikontingent).
- **Oberfläche:** bestehende App in `web/`; `LocalStore` wird durch einen `FirestoreStore` mit derselben `DataStore`-Schnittstelle ersetzt. Hosting: GitHub Pages oder Firebase Hosting.

### Reihenfolge
1. Firebase-Projekt, Firestore + Auth (E-Mail-Link), Security Rules, `FirestoreStore` → alle teilen dieselben Daten, Admin pflegt Teams/Trainer von Hand.
2. easyVerein: Belege per Cloud Function schreiben; wenn möglich Mannschaften/Trainer aus easyVerein-Gruppen übernehmen.

## Offen
- easyVerein: Tarif mit API? Wer erzeugt den Schlüssel? Kategorien je Mannschaft anlegen.
- Echte BBV-Gebührensätze.
- Firebase-Projekt anlegen (Owner: Vereins-Account), Blaze-Tarif für Cloud Functions.
- Hosting der Oberfläche: GitHub Pages (Repo öffentlich) oder Firebase Hosting.
- easyVerein: Sind Mannschaften als Gruppen angelegt und Trainer zugeordnet?
