import { useRef } from 'react';
import { useAppData } from '../data/AppData';

/** Kurzanleitung als Pop-up, je nach Rolle für Trainer oder Admin. */
export function HelpButton() {
  const { user } = useAppData();
  const ref = useRef<HTMLDialogElement>(null);
  if (!user) return null;
  const close = () => ref.current?.close();
  return (
    <>
      <button className="help-btn" type="button" aria-label="Kurzanleitung" onClick={() => ref.current?.showModal()}>?</button>
      <dialog ref={ref} className="help" aria-labelledby="help-title"
        onClick={(e) => { if (e.target === ref.current) close(); }}>
        <h2 id="help-title">Kurzanleitung{user.kind === 'admin' ? ' für den Admin' : ' für Trainer'}</h2>
        {user.kind === 'admin' ? <AdminHelp /> : <TrainerHelp />}
        <button className="btn" type="button" onClick={close}>Verstanden</button>
      </dialog>
    </>
  );
}

function TrainerHelp() {
  return (
    <ol>
      <li><b>Spiel wählen:</b> Unter „Heimspiele“ das Spiel antippen. Spiele der letzten 14 Tage kannst du nachtragen.</li>
      <li><b>Schiris eintragen:</b> Anzahl wählen, Name und Lizenz-Nr. eintragen. Die Gebühr ist ein Vorschlag – kommt z. B. nur ein Schiri, einfach anpassen und kurz den Grund angeben.</li>
      <li><b>Bar bezahlen und unterschreiben lassen:</b> Jeder Schiri unterschreibt mit dem Finger im Feld.</li>
      <li><b>„Quittung abschließen“ tippen.</b> Die Quittung geht als Erstattungsantrag an easyVerein, der Kassenwart prüft und erstattet dir den Betrag.</li>
      <li><b>Korrigieren:</b> Unter „Quittungen“ kannst du bearbeiten, solange sie noch nicht an easyVerein übertragen ist. Danach nur noch über den Kassenwart.</li>
    </ol>
  );
}

function AdminHelp() {
  return (
    <ol>
      <li><b>Spiele und Quittungen:</b> Du siehst alle Heimspiele und alle Quittungen, kannst sie bearbeiten und löschen. Löschen in der App löscht nicht in easyVerein.</li>
      <li><b>Gebühren:</b> Vorschläge je Gebührenklasse pflegen. Trainer können sie pro Spiel ändern.</li>
      <li><b>Teams:</b> Jedem Trainer seinen easyVerein-Kontakt zuordnen, damit die Erstattung an die richtige Person geht. Vertretungen unter „Zusätzliche Trainer“ anlegen. Buchungskonten sind optional.</li>
      <li><b>Zugänge:</b> Trainer- und Admin-Passwort ändern, easyVerein verbinden. „Jetzt übertragen“ schickt alles, was wartet oder fehlgeschlagen ist; sonst passiert das sofort beim Abschließen und nachts automatisch.</li>
      <li><b>In easyVerein:</b> Die Quittungen kommen unter „Rechnungen &amp; Belege“ als Erstattungsantrag im Status „zu prüfen“ an. Dort prüfen und erstatten.</li>
    </ol>
  );
}
