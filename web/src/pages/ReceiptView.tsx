import { useAppData } from '../data/AppData';
import { dateTime, eur, longDate } from '../lib/format';
import { canDelete, canEdit, canSeeSignatures } from '../lib/receipt';
import { go } from '../lib/router';
import { useState } from 'react';
import { evError, evTransferNow, useLiveReceiptStatus } from '../lib/easyverein';

export function ReceiptView({ nr }: { nr: string }) {
  const { receipts, visibleTeamIds, team, user, deleteReceipt } = useAppData();
  const live = useLiveReceiptStatus(nr);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const found = receipts.find((x) => x.nr === nr && visibleTeamIds.includes(x.teamId));
  const r = found && live?.status ? { ...found, ...live } as typeof found : found;
  if (!r) return <main className="app"><p className="empty">Quittung nicht gefunden.</p></main>;
  const t = team(r.teamId);

  return (
    <main className="app">
      <button className="back" onClick={() => go({ name: 'quittungen' })}>← Quittungen</button>
      <section className="receipt">
        <div className="rhead">
          <small>Quittung {r.nr} · {t.name}{r.game.spielNr ? ` · Spiel-Nr. ${r.game.spielNr}` : ''}</small>
          <strong>{r.game.home} – {r.game.away}</strong>
          <small>{longDate(r.game.date)}, {r.game.time} Uhr · {r.game.liga}{r.game.halle ? ` · ${r.game.halle}` : ''}</small>
        </div>
        <div className="perf" />
        <div className="rbody">
          {r.refs.map((ref, i) => (
            <div key={i}>
              <h2>{i + 1}. Schiedsrichter*in</h2>
              <div className="line"><span>{ref.name}</span><span>Lizenz {ref.lizenz || '–'}</span></div>
              <div className="line"><span>Spielleitungsgebühr</span><span>{eur(ref.gebuehr)}</span></div>
              <div className="line"><span>Fahrtkosten</span><span>{eur(ref.fahrt)}</span></div>
              {ref.signature && (canSeeSignatures(user) && ref.signature.startsWith('data:')
                ? <img className="sigimg" alt={`Unterschrift ${ref.name}`} src={ref.signature} />
                : <div className="signed">✓ Unterschrieben</div>)}
            </div>
          ))}
          {r.grund && <p className="note">Abweichung: {r.grund}</p>}
          <div className="total"><span>Gesamt bar bezahlt</span><b>{eur(r.total)}</b></div>
          <p className="note">Obigen Betrag bar erhalten. Bezahlt und quittiert von {r.quittiertVon} am {dateTime(r.quittiertAm)}.
            {r.geaendertAm && <> Geändert von {r.geaendertVon} am {dateTime(r.geaendertAm)}.</>}
          </p>

          {r.status === 'uebertragen' ? (
            <div className="status ok">✓ An easyVerein übertragen
              <span>Ausgabenbeleg {r.nr}{r.ev?.at ? ` am ${dateTime(r.ev.at)}` : ''}{t.kategorie ? ` · ${t.kategorie}` : ''}</span>
            </div>
          ) : r.status === 'fehler' ? (
            <div className="status bad">Übertragung an easyVerein fehlgeschlagen
              <span>{r.fehler || 'Unbekannter Fehler.'}{user?.kind === 'admin' ? ' Nach dem Beheben erneut freigeben.' : ' Der Kassenwart kümmert sich darum.'}</span>
            </div>
          ) : (
            <div className="status">Wartet auf Prüfung durch den Kassenwart
              <span>Nach seiner Freigabe geht sie als Beleg über {eur(r.total)} an easyVerein{t.kategorie ? ` (Buchungskonto ${t.kategorie})` : ''}.</span>
            </div>
          )}

          {user?.kind === 'admin' && r.status !== 'uebertragen' && (
            <button className="btn" disabled={busy} onClick={async () => {
              setBusy(true); setMsg(null);
              try {
                const res = await evTransferNow({ nr: r.nr });
                setMsg(res.failed.length ? `Fehler: ${res.failed[0].error}` : res.transferred ? 'Freigegeben und an easyVerein übertragen.' : 'Nichts übertragen.');
              } catch (e) { setMsg(evError(e)); } finally { setBusy(false); }
            }}>{busy ? 'Überträgt …' : 'Freigeben & an easyVerein übertragen'}</button>
          )}
          {msg && <p className="note" role="status">{msg}</p>}

          {canEdit(user, r) && (
            <button className="btn ghost" onClick={() => go({ name: 'bearbeiten', nr: r.nr })}>Quittung bearbeiten</button>
          )}
          {user?.kind === 'trainer' && r.status === 'uebertragen' && (
            <p className="note">Schon an easyVerein übertragen. Änderungen nur noch über den Kassenwart.</p>
          )}
          {canDelete(user) && (
            <button className="btn ghost" onClick={async () => { await deleteReceipt(r.nr); go({ name: 'quittungen' }); }}>
              Quittung löschen
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
