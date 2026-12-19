import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { SpeakerHigh, SpeakerSimpleSlash } from '@phosphor-icons/react';
import { useSettings, getSettings } from '../lib/settings';
import { content } from '../lib/content';
import { speak, speechAvailable } from '../lib/speech';
import type { Tok, Word } from '../lib/types';

// ---------- script helpers ----------
export function toSimp(trad: string) {
  const chars = content().chars;
  return [...trad].map(c => chars[c]?.s ?? c).join('');
}
/** Display a traditional string in the user's chosen script. */
export function zh(trad: string, simp?: string) {
  return getSettings().script === 'simp' ? (simp ?? toSimp(trad)) : trad;
}
/** Hook variant that re-renders on script change. */
export function useZh() {
  const s = useSettings();
  return (trad: string, simp?: string) => (s.script === 'simp' ? (simp ?? toSimp(trad)) : trad);
}

export function Hz({ t, s, className = '' }: { t: string; s?: string; className?: string }) {
  const z = useZh();
  return <span className={`zl-zh ${className}`} lang={useSettings().script === 'trad' ? 'zh-Hant' : 'zh-Hans'}>{z(t, s)}</span>;
}

/** Pinyin with per-syllable tone colours. */
export function Py({ py, tones, className = '' }: { py: string[]; tones?: number[]; className?: string }) {
  return (
    <span className={`zl-py ${className}`}>
      {py.map((p, i) => <span key={i} className={tones ? `t${tones[i] ?? 5}` : undefined}>{p}</span>)}
    </span>
  );
}

export function wordPy(w: Word, i = 0) {
  return { py: w.ps[i] ?? [w.py[i]], tones: w.tones[i] };
}

/** One token as hanzi with optional pinyin ruby. */
export function Ruby({ tok, pinyin, className = '', onClick, active }: { tok: Tok; pinyin: boolean; className?: string; onClick?: () => void; active?: boolean }) {
  const s = useSettings();
  const text = s.script === 'simp' ? tok.ts ?? tok.t : tok.t;
  // word-level ruby: the token's syllables sit above the whole word (avoids gaps between characters)
  const body = (
    <span className="zl-ruby">
      {pinyin && <span className="zl-ruby__py">{(tok.py ?? []).map((p, i) => <span key={i} className={`t${tok.tn?.[i] ?? 5}`}>{p}</span>)}{!tok.py?.length && '\u00a0'}</span>}
      <span className="zl-ruby__zh">{text}</span>
    </span>
  );
  const lang = s.script === 'trad' ? 'zh-Hant' : 'zh-Hans';
  if (!onClick) return <span lang={lang} className={`zl-tok ${className}`}>{body}</span>;
  return <button type="button" lang={lang} className={`zl-tok zl-tok--btn ${active ? 'is-active' : ''} ${className}`} onClick={onClick}>{body}</button>;
}

// ---------- controls ----------
export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="zl-seg" role="radiogroup" aria-label={label}>
      {options.map(o => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} className={`zl-seg__opt ${o.value === value ? 'is-active' : ''}`} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="zl-toggle">
      <button type="button" role="switch" aria-checked={checked} className="zl-switch" onClick={() => onChange(!checked)} />
      <span>{label}</span>
    </label>
  );
}

export function Meter({ label, value, weak }: { label: string; value: number; weak?: boolean }) {
  return (
    <div className="zl-meter" title={`${label}: ${Math.round(value * 100)}%`}>
      <span className="zl-meter__label">{label}</span>
      <span className={`zl-meter__bar ${weak ? 'is-weak' : ''}`}><span style={{ width: `${Math.round(value * 100)}%` }} /></span>
      <span className="zl-meter__val">{Math.round(value * 100)}%</span>
    </div>
  );
}

export function Ring({ value, children, color }: { value: number; children?: ReactNode; color?: string }) {
  return <span className="zl-ring" style={{ ['--p' as string]: Math.round(value * 100), ['--c' as string]: color ?? 'var(--indigo-600)' }}>{children}</span>;
}

export function AudioBtn({ text, label = 'Putar audio', size = 'sm', rate }: { text: string; label?: string; size?: 'sm' | 'md'; rate?: number }) {
  if (!speechAvailable()) return <span className="zl-btn zl-btn--ghost zl-btn--icon zl-btn--sm" title="Audio tidak tersedia di browser ini"><SpeakerSimpleSlash size={16} /></span>;
  return (
    <button type="button" className={`zl-btn zl-btn--ghost zl-btn--icon ${size === 'sm' ? 'zl-btn--sm' : ''}`} aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); speak(text, { rate }); }}>
      <SpeakerHigh size={size === 'sm' ? 16 : 20} />
    </button>
  );
}

const SRC: Record<string, { label: string; cls: string }> = {
  B: { label: 'Buku', cls: 'book' }, W: { label: 'Workbook', cls: 'book' }, C: { label: 'Buku hanzi', cls: 'book' },
  Q: { label: 'Quizlet', cls: 'outline' }, K: { label: 'Slide kelas', cls: 'class' }, G: { label: 'Latihan buku', cls: 'outline' },
};
export function SourceBadges({ src }: { src: string }) {
  return <>{[...src].filter(c => SRC[c]).map(c => <span key={c} className={`zl-badge zl-badge--${SRC[c].cls}`}>{SRC[c].label}</span>)}</>;
}

export function Wordmark() {
  return (
    <a href="#/" className="zl-wordmark" aria-label="字路 Zìlù — beranda">
      <span className="zl-seal" aria-hidden="true">字</span>
      <span className="zl-wordmark__text">
        <span className="zl-wordmark__zh">字路</span>
        <span className="zl-wordmark__en">Zìlù · 時代華語 1</span>
      </span>
    </a>
  );
}

// ---------- toasts ----------
type ToastItem = { id: number; text: ReactNode };
let toasts: ToastItem[] = [];
const tl = new Set<() => void>();
let tid = 0;
export function toast(text: ReactNode, ms = 3200) {
  const id = ++tid;
  toasts = [...toasts, { id, text }];
  tl.forEach(l => l());
  setTimeout(() => { toasts = toasts.filter(t => t.id !== id); tl.forEach(l => l()); }, ms);
}
export function Toasts() {
  const list = useSyncExternalStore((l) => { tl.add(l); return () => tl.delete(l); }, () => toasts);
  return <div className="zl-toasts" role="status" aria-live="polite">{list.map(t => <div key={t.id} className="zl-toast">{t.text}</div>)}</div>;
}

export function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const h = () => setM(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [q]);
  return m;
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="zl-empty">
      <span className="zl-empty__mark">{icon}</span>
      <p className="zl-empty__title">{title}</p>
      {children && <div className="zl-empty__body">{children}</div>}
    </div>
  );
}

export const pct = (x: number) => `${Math.round(x * 100)}%`;
