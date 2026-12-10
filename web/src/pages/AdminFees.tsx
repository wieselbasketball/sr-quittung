import { useMemo, useState } from 'react';
import { useAppData } from '../data/AppData';
import { Header } from '../components/Layout';
import { feeClassFor } from '../lib/fees';
import { formatAmount, parseAmount } from '../lib/format';
import type { FeeRule } from '../types';

type Field = 'pro' | 'allein' | 'fahrt';
const fields: [Field, string][] = [['pro', 'Je Schiri (2 Schiris)'], ['allein', 'Allein (1 Schiri)'], ['fahrt', 'Fahrtkosten']];

export function AdminFees() {
  const { feeRules, saveFeeRules, games } = useAppData();
  const [rows, setRows] = useState(() => feeRules.map((r) => ({
    klasse: r.klasse, pro: formatAmount(r.pro), allein: formatAmount(r.allein), fahrt: formatAmount(r.fahrt),
  })));
  const [msg, setMsg] = useState('');

  // Welche Ligen aus dem Spielplan fallen in welche Klasse?
  const ligenJeKlasse = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const g of games) {
      if (!g.liga) continue;
      const k = feeClassFor(g.liga);
      if (!m.has(k)) m.set(k, new Set());
      m.get(k)!.add(g.liga);
    }
    return m;
  }, [games]);

  const save = async () => {
    const rules: FeeRule[] = rows.map((r) => ({
      klasse: r.klasse, pro: parseAmount(r.pro), allein: parseAmount(r.allein), fahrt: parseAmount(r.fahrt),
    }));
    await saveFeeRules(rules);
    setMsg('Gespeichert.');
  };

  return (
    <main className="app">
      <Header title="Gebühren" note="Vorschläge für das Quittungsformular, Trainer können sie pro Spiel ändern. Die Liga eines Spiels bestimmt die Klasse. Beispielwerte: bitte mit der BBV-Ausschreibung abgleichen." />
      {rows.map((r, i) => {
        const ligen = [...(ligenJeKlasse.get(r.klasse) ?? [])].sort();
        return (
          <div className="card" key={r.klasse}>
            <b>{r.klasse}</b>
            <div className="grid3">
              {fields.map(([k, label]) => (
                <div key={k}>
                  <label htmlFor={`${k}-${i}`}>{label} €</label>
                  <input id={`${k}-${i}`} className="money" inputMode="decimal" value={r[k]}
                    onChange={(e) => setRows((p) => p.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
                </div>
              ))}
            </div>
            <details>
              <summary>{ligen.length} {ligen.length === 1 ? 'Liga' : 'Ligen'} aus dem Spielplan</summary>
              <p className="note">{ligen.join(' · ') || 'keine'}</p>
            </details>
          </div>
        );
      })}
      <button className="btn" onClick={save}>Speichern</button>
      <p className="note" role="status">{msg}</p>
    </main>
  );
}
