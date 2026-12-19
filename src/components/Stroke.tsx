import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { strokeUrl } from '../lib/content';
import { useSettings } from '../lib/settings';
import { toSimp } from './ui';

const cache = new Map<string, Promise<unknown>>();
function loader(ch: string, onLoad: (d: unknown) => void, onErr: (e?: unknown) => void) {
  if (!cache.has(ch)) cache.set(ch, fetch(strokeUrl(ch)).then(r => { if (!r.ok) throw new Error('no data'); return r.json(); }));
  cache.get(ch)!.then(onLoad, onErr);
}

const COLORS = { strokeColor: '#182b25', radicalColor: '#244b76', outlineColor: '#d4dbd8', drawingColor: '#244b76', highlightColor: '#c8642d' };

function Grid({ size }: { size: number }) {
  // 田字格 practice grid, as in the character workbook
  return (
    <svg className="zl-stroke__grid" width={size} height={size} aria-hidden="true">
      <rect x="0.5" y="0.5" width={size - 1} height={size - 1} fill="none" stroke="#e4a57d" />
      <line x1={size / 2} y1="0" x2={size / 2} y2={size} stroke="#e4a57d" strokeDasharray="4 4" />
      <line x1="0" y1={size / 2} x2={size} y2={size / 2} stroke="#e4a57d" strokeDasharray="4 4" />
      <line x1="0" y1="0" x2={size} y2={size} stroke="#f6dfcf" strokeDasharray="4 4" />
      <line x1={size} y1="0" x2="0" y2={size} stroke="#f6dfcf" strokeDasharray="4 4" />
    </svg>
  );
}

/** Animated stroke order with replay. */
export function StrokeAnim({ ch, size = 160 }: { ch: string; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const s = useSettings();
  const shown = s.script === 'simp' ? toSimp(ch) : ch;
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.innerHTML = '';
    setMissing(false);
    writer.current = HanziWriter.create(ref.current, shown, {
      width: size, height: size, padding: 8, showOutline: true, strokeAnimationSpeed: 1.2, delayBetweenStrokes: 160,
      charDataLoader: (c, onLoad, onErr) => loader(c, onLoad as (d: unknown) => void, () => { setMissing(true); onErr?.(); }), ...COLORS,
    });
    writer.current.animateCharacter();
  }, [shown, size]);
  return (
    <div className="zl-stroke" style={{ width: size, height: size }}>
      <Grid size={size} />
      <div ref={ref} className="zl-stroke__canvas" role="img" aria-label={`Urutan goresan ${shown}`} />
      {missing ? <span className="zl-stroke__missing body-s zl-faint">Data goresan tidak tersedia</span> :
        <button className="zl-btn zl-btn--secondary zl-btn--sm zl-stroke__replay" onClick={() => writer.current?.animateCharacter()}>Ulangi</button>}
    </div>
  );
}

/** Stroke-by-stroke quiz. Reports total mistakes when complete. */
export function StrokeQuiz({ ch, size = 260, outline, onComplete }: { ch: string; size?: number; outline: boolean; onComplete: (mistakes: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const s = useSettings();
  const shown = s.script === 'simp' ? toSimp(ch) : ch;
  const done = useRef(false);
  const [mistakes, setMistakes] = useState(0);
  const hintUsed = useRef(false);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.innerHTML = '';
    done.current = false;
    hintUsed.current = false;
    setMistakes(0);
    writer.current = HanziWriter.create(ref.current, shown, {
      width: size, height: size, padding: 10, showCharacter: false, showOutline: outline, showHintAfterMisses: 2,
      highlightOnComplete: true, charDataLoader: (c, onLoad, onErr) => loader(c, onLoad as (d: unknown) => void, () => onErr?.()), ...COLORS,
    });
    writer.current.quiz({
      onMistake: (d) => setMistakes(d.totalMistakes),
      onComplete: (d) => { if (!done.current) { done.current = true; onComplete(d.totalMistakes + (hintUsed.current ? 2 : 0)); } },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, size, outline]);
  return (
    <div className="zl-stack zl-gap-2" style={{ alignItems: 'center' }}>
      <div className="zl-stroke zl-stroke--quiz" style={{ width: size, height: size }}>
        <Grid size={size} />
        <div ref={ref} className="zl-stroke__canvas" aria-label={`Tulis ${shown} goresan demi goresan`} />
      </div>
      <div className="zl-row-flex zl-gap-2">
        <span className="body-s zl-faint zl-num">Salah goresan: {mistakes}</span>
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => { hintUsed.current = true; writer.current?.showOutline(); }}>Tampilkan bayangan</button>
      </div>
    </div>
  );
}
