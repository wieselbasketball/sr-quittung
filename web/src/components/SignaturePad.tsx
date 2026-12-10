import { useEffect, useRef } from 'react';

interface Props {
  label: string;
  value: string | null;
  onChange(dataUrl: string | null): void;
}

/** Unterschriftsfeld für Finger/Maus. Liefert die Unterschrift als PNG data URL. */
export function SignaturePad({ label, value, onChange }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const setup = () => {
      const rect = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      c.width = rect.width * dpr;
      c.height = rect.height * dpr;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = getComputedStyle(c).color;
      if (value) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
        img.src = value;
      }
    };
    setup();
    // value bewusst nicht als Abhängigkeit: sonst würde jeder Strich das Feld neu aufbauen
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c || value) return;
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  }, [value]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    let drawing = false;
    let moved = false;
    const pos = (e: PointerEvent) => {
      const b = c.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top] as const;
    };
    const down = (e: PointerEvent) => {
      drawing = true; moved = false;
      c.setPointerCapture(e.pointerId);
      ctx.beginPath(); ctx.moveTo(...pos(e));
    };
    const move = (e: PointerEvent) => {
      if (!drawing) return;
      moved = true; ctx.lineTo(...pos(e)); ctx.stroke();
    };
    const up = () => {
      if (drawing && moved) onChange(c.toDataURL('image/png'));
      drawing = false;
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    return () => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
      c.removeEventListener('pointercancel', up);
    };
  }, [onChange]);

  return (
    <div>
      <span className="label">{label}</span>
      <div className="sig">
        <canvas ref={canvas} aria-label={label} role="img" />
        {!value && <span className="sig-hint">Hier mit dem Finger unterschreiben</span>}
        <button type="button" className="sig-clear" onClick={() => onChange(null)}>Löschen</button>
      </div>
    </div>
  );
}
