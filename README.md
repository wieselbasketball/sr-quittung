# SR-Quittung · Weddinger Wiesel

Digitale Schiedsrichter-Quittungen für Heimspiele: Der Trainer wählt sein Heimspiel, zahlt die Schiris bar aus, beide unterschreiben auf seinem Handy, und die Quittung wird als ein Beleg (Gesamtbetrag) auf die Kategorie der Mannschaft in easyVerein gebucht.

## Stand

| Teil | Status |
|---|---|
| Oberfläche (`web/`) | ✅ läuft, Speicherung im Browser (bis Firestore) |
| Mannschaften & Heimspiele | ✅ echt, aus [wiesel-spielplan](https://github.com/wieselbasketball/wiesel-spielplan) (täglich von basketball-bund.net, Verein 1588; Teamnamen aus dem Control Panel) |
| Trainer | ✅ aus dem Control Panel der Website (`wiesel/v1/teams`), E-Mail ergänzt der Admin |
| easyVerein-Anbindung | ⏳ offen – API-Schlüssel / Tarif klären |
| Login (zwei zentrale Passwörter) + Firestore | ✅ Firebase-Projekt `wiesel-sr-quittung`, Regeln in `firestore.rules` |
| easyVerein-Übertragung (Cloud Functions in `functions/`) | ✅ gebaut – sofort nach dem Abschließen, nachts Nachholen + „Jetzt übertragen“; Veröffentlichung siehe unten |

Anforderungen und Plan: [docs/anforderungen.md](docs/anforderungen.md)

## Online

Bei jedem Push auf `main` veröffentlicht GitHub Actions (`.github/workflows/pages.yml`) die App (Beispieldaten, mit „Testen als …“):
https://quittung.wieselplus.de/

Einmalig nötig: unter Settings → Pages als Source „GitHub Actions“ wählen.

**Keine echten Personendaten und keine Schlüssel ins Repo** – Beispieldaten bleiben erfunden, Secrets gehören in Firebase/Secret Manager.

## Entwickeln

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm test           # Unit-Tests (Gebührenlogik)
npm run build      # statischer Build nach web/dist
```

Mannschaften und Heimspiele kommen aus `https://spielplan.wieselplus.de/data/spiele.json` (anderer Pfad über `VITE_SPIELPLAN_URL`), Trainer je Team aus `https://weddinger-wiesel.de/wp-json/wiesel/v1/teams?aktiv=1` (`VITE_CP_TEAMS_URL`). Gebühren werden je Gebührenklasse vorgeschlagen; die Klasse ergibt sich aus dem Liganamen (`web/src/lib/fees.ts`).

Anmeldung: Trainer- oder Admin-Passwort (zwei feste Firebase-Konten `basketball@weddinger-wiesel.de` für Trainer / `spielbetrieb@weddinger-wiesel.de` für den Admin; übergangsweise gelten auch die bisherigen `trainer@`/`kassenwart@`), Trainer wählen danach ihren Namen. Daten liegen in Firestore (`web/src/data/firestoreStore.ts`):

- `config/fees`, `config/teamSettings`, `config/manualTrainers` – Admin-Pflege
- `receipts/{nr}` – Quittungen ohne Unterschriften
- `signatures/{nr}` – Unterschriften, nur für das Admin-Konto lesbar

### Firebase einrichten / Regeln ändern

1. Firebase-Konsole → Authentication → E-Mail/Passwort aktivieren, die zwei Konten anlegen, unter Einstellungen → Autorisierte Domains `quittung.wieselplus.de` eintragen.
2. Firestore Database (Standort `europe-west3`) → Regeln → Inhalt von [`firestore.rules`](firestore.rules) einfügen → Veröffentlichen. Nach jeder Änderung an der Datei erneut.
3. Passwörter ändern: in der App als Kassenwart unter „Zugänge“ (braucht das aktuelle Passwort). Aktuelles vergessen: auf der Anmeldeseite „Passwort vergessen?“ – Firebase schickt den Link an basketball@ bzw. spielbetrieb@weddinger-wiesel.de. Notfalls in der Firebase-Konsole → Authentication → Users zurücksetzen.

## Aufbau

```
web/src/
  types.ts            Datenmodell (Team, Trainer, Spiel, Quittung, Gebührenregel)
  data/store.ts       DataStore-Schnittstelle + LocalStore (Browser + Beispieldaten)
  data/AppData.tsx    React-Context: lädt Daten, Anmeldung, Rechte (sichtbare Teams)
  lib/fees.ts         Gebührenvorschlag, Abweichung, Summe, Pflichtfelder (getestet)
  lib/router.ts       Hash-Routing (#spiele, #quittung/<spiel>, #q/<nr>, #quittungen, #gebuehren, #teams)
  pages/              Login, Heimspiele, Quittungsformular, Quittung, Liste, Admin-Seiten
  components/         Unterschriftsfeld, Kopfzeile, Navigation, Spielkarte
```

Das Backend (Firestore) wird als zweite `DataStore`-Implementierung (`FirestoreStore`) angebunden; die Oberfläche bleibt dabei unverändert.

## Fachliche Regeln

- Eine Quittung pro Spiel, 1 oder 2 Schiris.
- Gebühren werden aus der Gebührentabelle (Admin) **vorgeschlagen**, bleiben aber änderbar. Bei 1 Schiri gilt der Allein-Satz. Abweichungen werden markiert, ein Grund ist optional.
- Trainer sehen nur Heimspiele ihrer Mannschaften. Der Admin sieht alles, pflegt Gebühren und easyVerein-Kategorien und sieht als Einziger die Unterschriften.
- Quittungen ändern: Lizenz-Nr./Grund frei; Name oder Betrag geändert → neue Unterschrift nötig. Nach Übertragung an easyVerein nur noch Admin. Löschen nur Admin.
- Name und Unterschrift sind je Schiri Pflicht.

## easyVerein-Anbindung (`functions/`)

- `connectEasyverein`: Kassenwart fügt unter „Zugänge“ den Schlüssel ein; der Server prüft ihn, lädt die Buchungskonten und speichert ihn in `secrets/easyverein` (für Apps nicht lesbar).
- `transferOnSave`: sobald eine Quittung angelegt oder geändert wird (nicht bei reinen Status-Updates des Servers) → sofort übertragen.
- `nightlyTransfer` (3 Uhr) und `transferNow`: alle liegengebliebenen Quittungen mit Status `wartet`/`fehler` → Ausgabenbeleg (Entwurf) mit Belegtext → Quittungs-PDF anhängen → Entwurf abschließen → Status `uebertragen`. Fehler stehen an der Quittung.
- Schlüssel: 30 Tage gültig, ab Tag 15 erneuerbar – der Server erneuert nachts und wenn easyVerein `tokenRefreshNeeded` meldet.
- Buchungskonto je Mannschaft: `config/teamSettings` (Admin → Teams).
- Erstattungsempfänger: Trainer-ID → easyVerein-Kontakt in `config/trainerContacts` (Admin → Teams, Suche über `searchEasyvereinContacts`, liefert nur Name + ID). Der Beleg bekommt den Kontakt als `relatedAddress`; ohne Verknüpfung geht er mit dem Namen raus.
- Tests: `cd functions && npm test` (easyVerein wird nachgebildet).

### Server veröffentlichen

Automatisch per GitHub Action `.github/workflows/firebase.yml` bei Änderungen an `functions/`, `firestore.rules` oder `firebase.json` (auch von Hand startbar). Einmalig:

1. Google Cloud Console → Projekt `wiesel-sr-quittung` → IAM → Dienstkonten → „Dienstkonto erstellen“, Name `github-deploy`, Rolle **Bearbeiter (Editor)**.
2. Beim Dienstkonto → Schlüssel → „Schlüssel hinzufügen“ → JSON → Datei wird heruntergeladen.
3. GitHub → Repo → Settings → Secrets and variables → Actions → „New repository secret“: Name `FIREBASE_SERVICE_ACCOUNT`, Inhalt = komplette JSON-Datei. Datei danach löschen.
4. Actions → „Firebase (Server + Regeln)“ → „Run workflow“.

Ab dann werden auch die Firestore-Regeln automatisch eingespielt.
