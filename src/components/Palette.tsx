import { useEffect, useMemo, useRef, useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { go } from '../lib/router';
import { normalizeTyped } from '../lib/pinyin';
import { Hz, Py, wordPy } from './ui';
import type { Grammar, Word } from '../lib/types';

type Hit = { kind: 'word'; w: Word; score: number } | { kind: 'grammar'; g: Grammar; score: number };

/** Search words by hanzi (trad/simp), pinyin (marks, numbers or plain) or Indonesian meaning; and grammar by title. */
export function searchAll(q: string, limit = 30): Hit[] {
  const c = content();
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const hits: Hit[] = [];
  const isHan = /[\u3400-\u9fff]/.test(query);
  const typed = normalizeTyped(query);
  const plain = typed.map(s => s.base).join('');
  const hasTone = /[1-5]|[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(query);
  for (const w of c.words) {
    let score = 0;
    if (isHan) {
      for (const f of [...w.f, ...w.fs]) {
        if (f === query) score = Math.max(score, 100);
        else if (f.startsWith(query)) score = Math.max(score, 70);
        else if (f.includes(query)) score = Math.max(score, 50);
      }
    } else {
      const wp = w.ps.flat().join('').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ü/g, 'v').toLowerCase();
      if (plain && wp === plain) score = 90;
      else if (plain && plain.length >= 2 && wp.startsWith(plain)) score = 60;
      if (score && hasTone) {
        const want = typed.map(s => s.tone);
        const got = w.tones[0];
        if (want.length === got.length && want.every((t, i) => t === 5 || t === got[i])) score += 15; else score -= 40;
      }
      const a = w.arti.toLowerCase();
      if (query.length >= 2) {
        if (a.split(/[;,]\s*/).some(x => x === query)) score = Math.max(score, 85);
        else if (new RegExp(`\\b${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(a)) score = Math.max(score, 55);
      }
    }
    if (score > 0) hits.push({ kind: 'word', w, score: score - (w.lesson === 'W' ? 5 : 0) });
  }
  for (const g of c.grammar) {
    const hay = `${g.title} ${g.pattern.join(' ')} ${g.fungsi}`.toLowerCase();
    if (hay.includes(query)) hits.push({ kind: 'grammar', g, score: isHan ? 45 : 40 });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function Palette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => searchAll(q, 40), [q]);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => setActive(0), [q]);
  const open = (h: Hit) => { go(h.kind === 'word' ? `/dict/word/${encodeURIComponent(h.w.id)}` : `/dict/grammar/${h.g.id}`); onClose(); };
  return (
    <div className="zl-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="zl-dialog" role="dialog" aria-modal="true" aria-label="Kamus cepat">
        <div className="zl-palette__input">
          <MagnifyingGlass size={20} className="zl-faint" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari hanzi, pinyin (mai3, mǎi) atau arti…"
            aria-label="Cari di kamus"
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(hits.length - 1, a + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
              if (e.key === 'Enter' && hits[active]) open(hits[active]);
            }}
          />
          <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={onClose}>Tutup</button>
        </div>
        <div className="zl-palette__list" role="listbox">
          {!q && <p className="zl-faint body-s" style={{ padding: 12 }}>Ketik hanzi (繁 atau 简), pinyin dengan nada atau angka, atau arti dalam bahasa Indonesia. Tekan / di mana saja untuk membuka kamus ini.</p>}
          {q && !hits.length && <p className="zl-faint body-s" style={{ padding: 12 }}>Tidak ditemukan di kosakata Bab 0–8.</p>}
          {hits.map((h, i) => (
            <button key={h.kind === 'word' ? h.w.id : h.g.id} role="option" aria-selected={i === active} className={`zl-palette__item ${i === active ? 'is-active' : ''}`} onMouseEnter={() => setActive(i)} onClick={() => open(h)}>
              {h.kind === 'word' ? (
                <>
                  <Hz t={h.w.f.join(' / ')} s={h.w.fs.join(' / ')} className="zl-palette__zh" />
                  <span className="zl-stack zl-grow">
                    <Py {...wordPy(h.w)} className="body-s" />
                    <span className="body-s zl-muted">{h.w.arti}</span>
                  </span>
                  <span className="zl-badge zl-badge--outline">{h.w.lesson === 'W' ? 'Instruksi' : `Bab ${h.w.lesson}`}</span>
                </>
              ) : (
                <>
                  <span className="zl-badge zl-badge--book">Pola</span>
                  <span className="zl-stack zl-grow"><span className="title-s">{h.g.title}</span><span className="body-s zl-muted zl-zh">{h.g.pattern[0]}</span></span>
                  <span className="zl-badge zl-badge--outline">Bab {h.g.lesson}</span>
                </>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
