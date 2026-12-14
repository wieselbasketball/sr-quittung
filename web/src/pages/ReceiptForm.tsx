import { useCallback, useMemo, useState } from 'react';
import { useAppData } from '../data/AppData';
import { SignaturePad } from '../components/SignaturePad';
import { feeRuleFor, isDeviating, receiptTotal, suggestedFee, validateRefs } from '../lib/fees';
import { eur, formatAmount, longDate, parseAmount } from '../lib/format';
import { canEdit, editRef } from '../lib/receipt';
import { go } from '../lib/router';
import { SPIELPLAN_PORTAL_URL } from '../lib/spielplan';
import type { RefereeEntry } from '../types';

const emptyRef = (gebuehr: number, fahrt: number): RefereeEntry => ({ name: '', lizenz: '', gebuehr, fahrt, signature: null });

/** Neue Quittung (gameId) oder bestehende bearbeiten (editNr). */
export function ReceiptForm({ gameId, editNr }: { gameId?: string; editNr?: string }) {
  const { games, feeRules, team, user, visibleTeamIds, receipts, saveReceipt } = useAppData();
  const existing = editNr ? receipts.find((r) => r.nr === editNr) : undefined;
  const game = existing?.game ?? games.find((g) => g.id === gameId);
  const t = team(game?.teamId ?? '');
  const rule = feeRuleFor(feeRules, game?.liga ?? '');

  const [count, setCount] = useState<1 | 2>(() => (existing?.refs.length === 1 ? 1 : 2));
  const [refs, setRefs] = useState<RefereeEntry[]>(() =>
    [0, 1].map((i) => (existing?.refs[i] ? { ...existing.refs[i] } : emptyRef(existing ? rule.pro : rule.pro, rule.fahrt))));
  // Eingabetexte getrennt halten, damit "12," beim Tippen nicht zu "12" wird
  const [amountText, setAmountText] = useState<Record<string, string>>({});
  const [grund, setGrund] = useState(existing?.grund ?? '');
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const suggestion = suggestedFee(rule, count);
  const active = refs.slice(0, count);
  const total = receiptTotal(active);
  const deviates = active.some((r) => isDeviating(r, suggestion));
  const resignNeeded = existing ? active.some((r, i) => r.signature !== existing.refs[i]?.signature) : false;

  const update = useCallback((i: number, patch: Partial<RefereeEntry>) =>
    setRefs((prev) => prev.map((r, j) => (j === i ? editRef(existing?.refs[i], r, patch) : r))), [existing]);
  const sigHandlers = useMemo(() => [0, 1].map((i) => (sig: string | null) => update(i, { signature: sig })), [update]);

  const switchCount = useCallback((c: 1 | 2) => {
    const s = suggestedFee(rule, c);
    setCount(c);
    setRefs((prev) => prev.map((r, i) => editRef(existing?.refs[i], r, { gebuehr: s, ...(i === 1 && c === 1 ? { signature: null } : {}) })));
    setAmountText({});
  }, [rule, existing]);

  if (!game || !visibleTeamIds.includes(game.teamId)) {
    return <main className="app"><p className="empty">Dieses Spiel gibt es nicht oder es gehört nicht zu deinen Mannschaften.</p></main>;
  }
  if (editNr && (!existing || !canEdit(user, existing))) {
    return <main className="app"><p className="empty">Diese Quittung kann nicht mehr geändert werden. Bitte an den Kassenwart wenden.</p></main>;
  }
  if (!existing && receipts.some((r) => r.game.id === game.id)) {
    return <main className="app"><p className="empty">Für dieses Spiel gibt es schon eine Quittung.</p></main>;
  }

  const userName = user?.kind === 'admin' ? user.name : user?.trainer.name ?? '';

  const submit = async () => {
    const errs = validateRefs(active);
    setErrors(errs);
    if (errs.length || !user) return;
    setSaving(true);
    const nr = existing?.nr ?? `SRQ-${game.id}`;
    const now = new Date().toISOString();
    await saveReceipt({
      nr, game, teamId: game.teamId, teamName: t.name, kategorie: t.kategorie, refs: active, grund: deviates ? grund : '', total,
      quittiertVon: existing?.quittiertVon ?? userName,
      quittiertVonId: existing?.quittiertVonId ?? (user.kind === 'admin' ? 'admin' : user.trainer.id),
      quittiertAm: existing?.quittiertAm ?? now,
      ...(existing ? { geaendertVon: userName, geaendertAm: now } : {}),
      status: existing?.status ?? 'wartet',
    });
    go({ name: 'quittung', nr });
  };

  const amountField = (i: number, key: 'gebuehr' | 'fahrt', label: string) => {
    const id = `${key}${i}`;
    return (
      <div>
        <label htmlFor={id}>{label}</label>
        <input id={id} className="money" inputMode="decimal"
          value={amountText[id] ?? formatAmount(refs[i][key])}
          onChange={(e) => { setAmountText((p) => ({ ...p, [id]: e.target.value })); update(i, { [key]: parseAmount(e.target.value) }); }} />
      </div>
    );
  };

  return (
    <main className="app receipt-form">
      {existing
        ? <button className="back" onClick={() => go({ name: 'quittung', nr: existing.nr })}>← Quittung</button>
        : <button className="back" onClick={() => go({ name: 'spiele' })}>← Heimspiele</button>}
      <section className="receipt">
        <div className="rhead">
          <small>{existing ? `Quittung ${existing.nr} bearbeiten` : 'Quittung über Schiedsrichtergebühren'} · {t.name}{game.spielNr ? ` · Spiel-Nr. ${game.spielNr}` : ''}</small>
          <strong>{game.home} – {game.away}</strong>
          <small>{longDate(game.date)}, {game.time} Uhr · {game.liga}</small>
          <a className="rhead-link" href={SPIELPLAN_PORTAL_URL} target="_blank" rel="noopener">Im Spielplan ↗</a>
        </div>
        <div className="perf" />
        <div className="rbody">
          {existing && (
            <p className="note">Lizenz-Nr. und Grund kannst du einfach korrigieren. Änderst du Name oder Betrag eines Schiris, muss er neu unterschreiben.</p>
          )}
          <div className="count-row">
          <span className="label">Wie viele Schiris sind da?</span>
          <div className="seg" role="group">
            {([1, 2] as const).map((c) => (
              <button key={c} type="button" aria-pressed={count === c} onClick={() => switchCount(c)}>
                {c === 1 ? '1 Schiri' : '2 Schiris'}
              </button>
            ))}
          </div>
          </div>

          <div className="refs">
          {active.map((r, i) => {
            const keptSignature = Boolean(existing && r.signature && r.signature === existing.refs[i]?.signature);
            return (
              <fieldset key={i}>
                <legend>{i + 1}. Schiedsrichter*in</legend>
                <div className="grid">
                  <div>
                    <label htmlFor={`name${i}`}>Name</label>
                    <input id={`name${i}`} autoComplete="off" value={r.name} onChange={(e) => update(i, { name: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor={`liz${i}`}>Lizenz-Nr.</label>
                    <input id={`liz${i}`} inputMode="numeric" value={r.lizenz} onChange={(e) => update(i, { lizenz: e.target.value })} />
                  </div>
                  {amountField(i, 'gebuehr', 'Spielleitungsgebühr €')}
                  {amountField(i, 'fahrt', 'Fahrtkosten €')}
                </div>
                <p className={isDeviating(r, suggestion) ? 'dev' : 'hint'}>
                  {isDeviating(r, suggestion) ? `Abweichend vom Vorschlag (${eur(suggestion)})` : `Vorschlag „${rule.klasse}“: ${eur(suggestion)}`}
                </p>
                {keptSignature ? (
                  <div className="signed">✓ Unterschrieben<span>Bleibt gültig, solange Name und Beträge gleich bleiben.</span></div>
                ) : (
                  <SignaturePad key={`${i}-${existing ? 'neu' : 'erst'}`}
                    label={existing ? 'Neu unterschreiben: Betrag bar erhalten' : 'Unterschrift: Betrag bar erhalten'}
                    value={r.signature} onChange={sigHandlers[i]} />
                )}
              </fieldset>
            );
          })}
          </div>

          <div className="rfoot">
          {deviates && (
            <div className="grund">
              <label htmlFor="grund">Grund für abweichenden Betrag (optional)</label>
              <input id="grund" value={grund} placeholder="z. B. Doppeleinsatz, verkürzte Spielzeit" onChange={(e) => setGrund(e.target.value)} />
            </div>
          )}

          <div className="total"><span>Gesamt bar bezahlt</span><b>{eur(total)}</b></div>
          <p className="note">Erstattung an {existing?.quittiertVon ?? userName}</p>
          {errors.length > 0 && <p className="err" role="alert">{errors.join(' · ')}</p>}
          <button className="btn" disabled={saving} onClick={submit}>
            {existing ? (resignNeeded ? 'Mit neuer Unterschrift speichern' : 'Änderungen speichern') : 'Quittung abschließen'}
          </button>
          </div>
        </div>
      </section>
    </main>
  );
}
