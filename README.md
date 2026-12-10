# SR-Quittung · Weddinger Wiesel

Digitale Schiedsrichter-Quittungen für Heimspiele: Der Trainer wählt sein Heimspiel, zahlt die Schiris bar aus, beide unterschreiben auf seinem Handy, und die Quittung wird als ein Beleg (Gesamtbetrag) auf die Kategorie der Mannschaft in easyVerein gebucht.

## Stand

| Teil | Status |
|---|---|
| Oberfläche (`web/`) | ✅ läuft mit Beispieldaten, Speicherung im Browser |
| Spielplan-Import (basketball-bund.net) | ⏳ offen – Club-ID fehlt |
| easyVerein-Anbindung | ⏳ offen – API-Schlüssel / Tarif klären |
| Backend: Firestore, Firebase Auth (E-Mail-Link), Cloud Functions | ⏳ geplant – siehe docs/anforderungen.md |

Anforderungen und Plan: [docs/anforderungen.md](docs/anforderungen.md)

## Online

Bei jedem Push auf `main` veröffentlicht GitHub Actions (`.github/workflows/pages.yml`):

- App (Beispieldaten, mit „Testen als …“): https://wieselbasketball.github.io/sr-quittung/
- Klickbarer Prototyp: https://wieselbasketball.github.io/sr-quittung/prototyp/

Einmalig nötig: Repo öffentlich (oder GitHub Team) und unter Settings → Pages als Source „GitHub Actions“ wählen.

**Keine echten Personendaten und keine Schlüssel ins Repo** – Beispieldaten bleiben erfunden, Secrets gehören in Firebase/Secret Manager.

## Entwickeln

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm test           # Unit-Tests (Gebührenlogik)
npm run build      # statischer Build nach web/dist
```

Im Entwicklungsmodus gibt es auf der Anmeldeseite „Testen als …“, um als Trainer oder Kassenwart (Admin) einzusteigen. Für einen Demo-Build mit diesen Knöpfen: `VITE_DEMO_LOGIN=true npm run build`.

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
- Trainer sehen nur Heimspiele ihrer Mannschaften. Der Admin sieht alles und pflegt Gebühren, Mannschaften (Liga, easyVerein-Kategorie) und Trainer.
- Name und Unterschrift sind je Schiri Pflicht.
