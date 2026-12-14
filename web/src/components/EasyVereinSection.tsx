import { useEffect, useState } from 'react';
import { dateTime } from '../lib/format';
import { evConnect, evDisconnect, evError, evReady, evReloadAccounts, evTransferNow, useEvStatus } from '../lib/easyverein';

const DAY = 86_400_000;

/**
 * Bereich „easyVerein“ unter Zugänge. Erscheint erst, wenn die Server-Funktionen laufen –
 * dann kann der Kassenwart den Schlüssel einfügen, ohne auf jemanden warten zu müssen.
 */
export function EasyVereinSection() {
  const [ready, setReady] = useState<'pruefen' | 'ja' | 'nein'>('pruefen');
  const [readyErr, setReadyErr] = useState('');
  const status = useEvStatus();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { evReady().then(() => setReady('ja'), (e) => { setReadyErr(evError(e)); setReady('nein'); }); }, []);
  if (ready === 'pruefen') return null;
  if (ready === 'nein') {
    return (
      <section className="card" aria-labelledby="ev-h">
        <b id="ev-h">easyVerein</b>
        <p className="err" role="alert">Server nicht erreichbar: {readyErr}</p>
      </section>
    );
  }

  const run = async (label: string, fn: () => Promise<string>) => {
    setBusy(label); setMsg(null);
    try { setMsg({ ok: true, text: await fn() }); } catch (e) { setMsg({ ok: false, text: evError(e) }); } finally { setBusy(null); }
  };

  const connected = Boolean(status?.connected);
  const validUntil = status?.tokenIssuedAt ? new Date(status.tokenIssuedAt + 30 * DAY).toISOString() : null;

  return (
    <section className="card" aria-labelledby="ev-h">
      <b id="ev-h">easyVerein</b>
      {connected ? (
        <p className="ok-msg">✓ Verbunden{status?.connectedAt ? ` seit ${dateTime(status.connectedAt)}` : ''} · {status?.accounts?.length ?? 0} Buchungskonten</p>
      ) : (
        <p className="note">Noch nicht verbunden. Schlüssel in easyVerein unter Einstellungen → easyVerein API für die Gruppe „SR-Quittung-App“ erzeugen und hier einfügen.</p>
      )}
      {status?.error && <p className="err" role="alert">{status.error}</p>}
      {connected && (
        <ul className="facts">
          {validUntil && <li>Schlüssel gültig bis {dateTime(validUntil)} – wird nachts automatisch erneuert</li>}
          <li>Quittungen gehen erst nach deiner Freigabe an easyVerein{status?.lastRun ? ` · zuletzt ${dateTime(status.lastRun.at)}: ${status.lastRun.transferred} übertragen, ${status.lastRun.failed} Fehler` : ''}</li>
        </ul>
      )}

      <form onSubmit={(e) => {
        e.preventDefault();
        void run('connect', async () => {
          const r = await evConnect({ token: token.trim() });
          setToken('');
          return `Verbunden – ${r.accounts} Buchungskonten gefunden. Jetzt unter „Teams“ die Konten zuordnen, Quittungen gehen erst raus, wenn du sie an der Quittung oder hier freigibst.`;
        });
      }}>
        <label htmlFor="ev-token">{connected ? 'Neuen Schlüssel einfügen' : 'easyVerein-Schlüssel'}</label>
        <input id="ev-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
        <button className="btn" type="submit" disabled={!token.trim() || busy !== null}>{busy === 'connect' ? 'Verbinden …' : 'Verbinden'}</button>
      </form>

      {connected && (
        <>
          <button className="btn ghost" disabled={busy !== null} onClick={() => void run('transfer', async () => {
            const r = await evTransferNow();
            return r.failed.length
              ? `${r.transferred} übertragen, ${r.failed.length} mit Fehler – Grund steht an der Quittung.`
              : r.transferred ? `${r.transferred} Quittung(en) übertragen.` : 'Nichts offen – alles schon übertragen.';
          })}>{busy === 'transfer' ? 'Überträgt …' : 'Alle offenen freigeben und übertragen'}</button>
          <button className="btn ghost" disabled={busy !== null} onClick={() => void run('reload', async () => {
            const r = await evReloadAccounts();
            return `${r.accounts} Buchungskonten geladen.`;
          })}>{busy === 'reload' ? 'Lädt …' : 'Buchungskonten neu laden'}</button>
          <button className="link" disabled={busy !== null} onClick={() => void run('disconnect', async () => {
            await evDisconnect();
            return 'Getrennt. Den Schlüssel bitte auch in easyVerein löschen.';
          })}>Verbindung trennen</button>
        </>
      )}
      {msg && <p className={msg.ok ? 'ok-msg' : 'err'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
    </section>
  );
}
