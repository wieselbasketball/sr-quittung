import { useState } from 'react';
import { evError, evSearchContacts } from '../lib/easyverein';

interface Props {
  trainerName: string;
  value?: { id: number; name: string };
  enabled: boolean;
  onChange(v: { id: number; name: string } | undefined): void;
}

/** easyVerein-Kontakt eines Trainers suchen und verknüpfen (Erstattungsempfänger). */
export function ContactPicker({ trainerName, value, enabled, onChange }: Props) {
  const [query, setQuery] = useState(trainerName);
  const [results, setResults] = useState<{ id: number; name: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!enabled) return <span className="meta">easyVerein-Kontakt: erst unter „Zugänge“ verbinden</span>;

  if (value && results === null) {
    return (
      <div className="contact">
        <span className="ok-msg">✓ {value.name}</span>
        <button type="button" className="link" onClick={() => setResults([])}>ändern</button>
      </div>
    );
  }

  const search = async () => {
    setBusy(true); setErr('');
    try { setResults((await evSearchContacts({ query })).contacts); } catch (e) { setErr(evError(e)); } finally { setBusy(false); }
  };

  return (
    <div className="contact">
      <div className="search-row">
        <input aria-label={`easyVerein-Kontakt für ${trainerName} suchen`} value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search(); } }} />
        <button type="button" className="btn ghost small" disabled={busy || !query.trim()} onClick={() => void search()}>
          {busy ? '…' : 'Suchen'}
        </button>
      </div>
      {err && <p className="err">{err}</p>}
      {results && results.length === 0 && !busy && query && <p className="meta">Kein Kontakt gefunden – anders schreiben, z. B. Nachname.</p>}
      {results && results.length > 0 && (
        <div className="choices">
          {results.map((c) => (
            <button type="button" key={c.id} className={`choice${value?.id === c.id ? ' on' : ''}`}
              onClick={() => { onChange(c); setResults(null); }}>{c.name}</button>
          ))}
        </div>
      )}
      {value && <button type="button" className="link" onClick={() => { onChange(undefined); setResults(null); }}>Verknüpfung lösen</button>}
    </div>
  );
}
