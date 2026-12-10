import { useState } from 'react';
import { useAppData } from '../data/AppData';
import { Header } from '../components/Layout';
import { formatAmount, parseAmount } from '../lib/format';
import type { FeeRule } from '../types';

type Field = 'pro' | 'allein' | 'fahrt';
const fields: [Field, string][] = [['pro', 'Je Schiri (2)'], ['allein', 'Allein (1)'], ['fahrt', 'Fahrt']];

export function AdminFees() {
  const { feeRules, saveFeeRules } = useAppData();
  const [rows, setRows] = useState(() => feeRules.map((r) => ({
    liga: r.liga, pro: formatAmount(r.pro), allein: formatAmount(r.allein), fahrt: formatAmount(r.fahrt),
  })));
  const [msg, setMsg] = useState('');

  const save = async () => {
    const rules: FeeRule[] = rows
      .filter((r) => r.liga.trim())
      .map((r) => ({ liga: r.liga.trim(), pro: parseAmount(r.pro), allein: parseAmount(r.allein), fahrt: parseAmount(r.fahrt) }));
    await saveFeeRules(rules);
    setMsg('Gespeichert.');
  };

  return (
    <main className="app">
      <Header title="Gebührentabelle" note="Vorschläge für das Formular, Trainer können sie pro Spiel ändern. Beispielwerte: bitte mit der BBV-Ausschreibung abgleichen." />
      <div className="card">
        <table>
          <thead><tr><th>Liga</th>{fields.map(([, l]) => <th key={l} className="n">{l}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td><input aria-label="Liga" value={r.liga} onChange={(e) => setRows((p) => p.map((x, j) => j === i ? { ...x, liga: e.target.value } : x))} /></td>
                {fields.map(([k]) => (
                  <td key={k} className="n">
                    <input className="money" inputMode="decimal" aria-label={`${r.liga} ${k}`} value={r[k]}
                      onChange={(e) => setRows((p) => p.map((x, j) => j === i ? { ...x, [k]: e.target.value } : x))} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <button className="btn ghost small" onClick={() => setRows((p) => [...p, { liga: '', pro: '0', allein: '0', fahrt: '0' }])}>Liga hinzufügen</button>
        <button className="btn" onClick={save}>Speichern</button>
        <p className="note" role="status">{msg}</p>
      </div>
    </main>
  );
}
