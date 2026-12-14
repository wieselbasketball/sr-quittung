import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Receipt } from './types.js';

const eur = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }).replace(/ /g, ' ');
const de = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
};
const deTime = (iso: string) =>
  new Date(iso).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' });

/** Standardschrift kann nur WinAnsi: alles andere ersetzen, damit die PDF-Erzeugung nie scheitert */
export function safe(s: string): string {
  return (s ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[^\x20-\x7e -ÿ€–—…]/g, '?');
}

/** Quittung als PDF (A4) mit Spieldaten, Schiris, Beträgen und Unterschriften. */
export async function buildReceiptPdf(r: Receipt, signatures: Record<string, string>, teamName: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Quittung ${r.nr}`);
  doc.setAuthor('Weddinger Wiesel e.V. – SR-Quittung');
  const page = doc.addPage([595.28, 841.89]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const M = 56;
  let y = 790;

  const text = (s: string, x: number, size = 11, f: PDFFont = font, color = rgb(0.09, 0.09, 0.11)) =>
    page.drawText(safe(s), { x, y, size, font: f, color });
  const line = (p: PDFPage, yy: number) => p.drawLine({ start: { x: M, y: yy }, end: { x: 595.28 - M, y: yy }, thickness: 0.6, color: rgb(0.75, 0.73, 0.7) });
  const right = (s: string, xr: number, size = 11, f: PDFFont = font) => {
    const t = safe(s);
    page.drawText(t, { x: xr - f.widthOfTextAtSize(t, size), y, size, font: f });
  };

  text('Weddinger Wiesel e.V.', M, 10, font, rgb(0.4, 0.4, 0.4)); y -= 22;
  text('Quittung über Schiedsrichtergebühren', M, 18, bold); y -= 20;
  text(`${r.nr} · ${teamName}${r.game.spielNr ? ` · Spiel-Nr. ${r.game.spielNr}` : ''}`, M, 10, font, rgb(0.4, 0.4, 0.4)); y -= 26;

  text(`${r.game.home} – ${r.game.away}`, M, 13, bold); y -= 17;
  text(`${de(r.game.date)}, ${r.game.time} Uhr · ${r.game.liga}`, M); y -= 15;
  if (r.game.halle) { text(r.game.halle, M); y -= 15; }
  y -= 8; line(page, y); y -= 24;

  for (let i = 0; i < r.refs.length; i++) {
    const ref = r.refs[i];
    text(`${i + 1}. Schiedsrichter*in`, M, 12, bold); y -= 17;
    text(`${ref.name}${ref.lizenz ? ` (Lizenz ${ref.lizenz})` : ''}`, M); y -= 15;
    text('Spielleitungsgebühr', M); right(eur(ref.gebuehr), 595.28 - M); y -= 15;
    text('Fahrtkosten', M); right(eur(ref.fahrt), 595.28 - M); y -= 12;
    const sig = signatures[String(i)];
    if (sig?.startsWith('data:image/png;base64,')) {
      const png = await doc.embedPng(Buffer.from(sig.split(',')[1], 'base64'));
      const h = 54;
      const w = Math.min((png.width / png.height) * h, 240);
      y -= h + 4;
      page.drawImage(png, { x: M, y, width: w, height: h });
      page.drawLine({ start: { x: M, y: y - 2 }, end: { x: M + 240, y: y - 2 }, thickness: 0.5, color: rgb(0.5, 0.5, 0.5) });
      y -= 14;
      text('Unterschrift: Betrag bar erhalten', M, 8, font, rgb(0.4, 0.4, 0.4));
    } else {
      y -= 14;
      text('Unterschrift fehlt', M, 9, bold, rgb(0.8, 0.2, 0.1));
    }
    y -= 26;
  }

  line(page, y + 8); y -= 10;
  text('Gesamt bar bezahlt', M, 13, bold); right(eur(r.total), 595.28 - M, 13, bold); y -= 26;
  if (r.grund) { text(`Abweichung vom Gebührensatz: ${r.grund}`, M, 10); y -= 15; }
  text(`Bezahlt und quittiert von ${r.quittiertVon} am ${deTime(r.quittiertAm)}.`, M, 10); y -= 14;
  if (r.geaendertAm) { text(`Geändert von ${r.geaendertVon ?? '?'} am ${deTime(r.geaendertAm)}.`, M, 10); y -= 14; }
  text(`Erstattung an: ${r.quittiertVon}`, M, 10); y -= 14;

  return doc.save();
}
