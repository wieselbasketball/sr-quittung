import { useCallback, useMemo, useState } from 'react';
import { useAppData } from '../data/AppData';
import { SignaturePad } from '../components/SignaturePad';
import { feeRuleFor, isDeviating, receiptTotal, suggestedFee, validateRefs } from '../lib/fees';
import { eur, formatAmount, longDate, parseAmount } from '../lib/format';
import { go } from '../lib/router';
import type { RefereeEntry } from '../types';

export function ReceiptForm({ gameId }: { gameId: string }) {
  const { games, feeRules, team, user, visibleTeamIds, receipts, saveReceipt } = useAppData();
  const game = games.find((g) => g.id === gameId);
  const t = team(game?.teamId ?? '');
  const rule = feeRuleFor(feeRules, game?.liga ?? '');

  const [count, setCount] = useState<1 | 2>(2);
  const [refs, setRefs] = useState<RefereeEntry[]>(() =>
    [0, 1].map(() => ({ name: '', lizenz: '', gebuehr: rule.pro, fahrt: rule.fahrt, signature: null })));
  // Eingabetexte getrennt halten, damit "12," beim Tippen nicht zu "12" wird
  const [amountText, setAmountText] = useState<Record<string, string>>({});
  const [grund, setGrund] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const suggestion = suggestedFee(rule, count);
  const active = refs.slice(0, count);
  const total = receiptTotal(active);
  const deviates = active.some((r) => isDeviating(r, suggestion));

  const update = (i: number, patch: Partial<RefereeEntry>) =>
    setRefs((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const sigHandlers = useMemo(
    () => [0, 1].map((i) => (sig: string | null) => update(i, { signature: sig })), []);

  const switchCount = useCallback((c: 1 | 2) => {
    const s = suggestedFee(rule, c);
    setCount(c);
    setRefs((prev) => prev.map((r, i) => ({ ...r, gebuehr: s, signature: i === 1 && c === 1 ? null : r.signature })));
    setAmountText({});
  }, [rule]);

  if (!game || !visibleTeamIds.includes(game.teamId)) {
    return <main className="app"><p className="empty">Dieses Spiel gibt es nicht oder es gehört nicht zu deinen Mannschaften.</p></main>;
  }
  if (receipts.some((r) => r.game.id === game.id)) {
    return <main className="app"><p className="empty">Für dieses Spiel gibt es schon eine Quittung.</p></main>;
  }

  const submit = async () => {
    const errs = validateRefs(active);
    setErrors(errs);
    if (errs.length || !user) return;
    setSaving(true);
    const nr = `SRQ-${game.id}`;
    await saveReceipt({
      nr, game, teamId: game.teamId, kategorie: t.kategorie, refs: active, grund: deviates ? grund : '',
      total, quittiertVon: user.kind === 'admin' ? user.name : user.trainer.name,
      quittiertAm: new Date().toISOString(), status: 'wartet',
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
    <main className="app">
      <button className="back" onClick={() => go({ name: 'spiele' })}>← Heimspiele</button>
      <section className="receipt">
        <div className="rhead">
          <small>Quittung über Schiedsrichtergebühren · {t.name}{game.spielNr ? ` · Spiel-Nr. ${game.spielNr}` : ''}</small>
          <strong>{game.home} – {game.away}</strong>
          <small>{longDate(game.date)}, {game.time} Uhr · {game.liga}</small>
        </div>
        <div className="perf" />
        <div className="rbody">
          <span className="label">Wie viele Schiris sind da?</span>
          <div className="seg" role="group">
            {([1, 2] as const).map((c) => (
              <button key={c} type="button" aria-pressed={count === c} onClick={() => switchCount(c)}>
                {c === 1 ? '1 Schiri' : '2 Schiris'}
              </button>
            ))}
          </div>

          {active.map((r, i) => (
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
              <SignaturePad label="Unterschrift: Betrag bar erhalten" value={r.signature} onChange={sigHandlers[i]} />
            </fieldset>
          ))}

          {deviates && (
            <>
              <label htmlFor="grund">Grund für abweichenden Betrag (optional)</label>
              <input id="grund" value={grund} placeholder="z. B. Doppeleinsatz, verkürzte Spielzeit" onChange={(e) => setGrund(e.target.value)} />
            </>
          )}

          <div className="total"><span>Gesamt bar bezahlt</span><b>{eur(total)}</b></div>
          <p className="note">Wird gebucht auf: {t.kategorie || 'keine Kategorie hinterlegt'}</p>
          {errors.length > 0 && <p className="err" role="alert">{errors.join(' · ')}</p>}
          <button className="btn" disabled={saving} onClick={submit}>Quittung abschließen</button>
        </div>
      </section>
    </main>
  );
}
