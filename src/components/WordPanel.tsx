import { ArrowSquareOut, X, Barbell } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { mastery, traceStrength, useProgress, introduceWord } from '../lib/srs';
import { go } from '../lib/router';
import type { Tok, Word } from '../lib/types';
import { TRACE_LABEL } from '../lib/types';
import { AudioBtn, Hz, Meter, Py, SourceBadges, wordPy, toast } from './ui';
import { writingChars } from '../lib/session';

export const MASTERY_LABEL = { baru: 'Baru', sedang: 'Sedang dipelajari', dikuasai: 'Dikuasai' } as const;

/** Characters in the lexicon sharing a radical with `ch` (the "hanzi family"). */
export function family(ch: string, limit = 10) {
  const chars = content().chars;
  const r = chars[ch]?.r;
  if (!r) return [];
  return Object.entries(chars).filter(([c, i]) => c !== ch && i.r === r && i.first !== undefined).sort((a, b) => (a[1].first ?? 99) - (b[1].first ?? 99)).slice(0, limit).map(([c]) => c);
}

export function MasteryBadge({ id }: { id: string }) {
  useProgress();
  const m = mastery(id);
  return <span className={`zl-badge ${m === 'dikuasai' ? 'zl-badge--ok' : m === 'sedang' ? 'zl-badge--pencil' : 'zl-badge--outline'}`}>{MASTERY_LABEL[m]}</span>;
}

export function TraceMeters({ id, word }: { id: string; word: Word }) {
  useProgress();
  const ws = writingChars(word);
  return (
    <div className="zl-stack zl-gap-2">
      {(['R', 'P', 'A', 'T'] as const).map(t => <Meter key={t} label={TRACE_LABEL[t]} value={traceStrength(id, t)} weak={traceStrength(id, t) < 0.5} />)}
      {ws.map(c => <Meter key={c} label={`Tulis ${c}`} value={traceStrength(`c:${c}`, 'W')} weak />)}
    </div>
  );
}

export function WordPanel({ tok, word, gloss, onClose, sheet }: { tok?: Tok; word: Word; gloss?: string; onClose?: () => void; sheet?: boolean }) {
  const c = content();
  const prog = useProgress();
  const py = tok?.py ? { py: tok.py, tones: tok.tn } : wordPy(word);
  const ctxDiffers = tok?.py && tok.py.join('') !== word.ps[0].join('');
  const firstChar = [...word.f[0]][0];
  const fam = family(firstChar, 8);
  const alts = (tok?.alt ?? []).map(id => c.wordById.get(id)).filter(Boolean) as Word[];
  const known = prog.words.has(word.id);
  return (
    <aside className={`zl-wordpanel ${sheet ? 'is-sheet' : ''}`} aria-label="Panel kata">
      <div className="zl-wordpanel__head">
        <div className="zl-stack zl-gap-1">
          <Hz t={tok?.t ?? word.f[0]} s={tok?.ts ?? word.fs[0]} className="zl-wordpanel__zh" />
          <span className="zl-row-flex zl-gap-2"><Py {...py} className="title-m" /><AudioBtn text={tok?.t ?? word.f[0]} label="Dengar kata" /></span>
        </div>
        {onClose && <button className="zl-btn zl-btn--ghost zl-btn--icon zl-btn--sm" onClick={onClose} aria-label="Tutup panel"><X size={16} /></button>}
      </div>
      <dl className="zl-wordpanel__dl">
        {gloss && <><dt>Arti di kalimat ini</dt><dd className="title-s">{gloss}</dd></>}
        <dt>{gloss ? 'Arti umum' : 'Arti'}</dt><dd>{word.arti}</dd>
        {ctxDiffers && <><dt>Bentuk kamus</dt><dd><Py py={word.ps[0]} tones={word.tones[0]} /> <span className="zl-faint body-s">(berubah nada di kalimat ini)</span></dd></>}
        {tok?.mo && <><dt>Bagian dari</dt><dd><Hz t={word.f[0]} s={word.fs[0]} /> — kata ini dipisah atau diulang dalam pola</dd></>}
        {word.m && <><dt>Kata satuan</dt><dd>{word.m.map(m => <Hz key={m} t={`一${m}${word.f[0]}`} className="zl-wordpanel__m" />)}</dd></>}
        {word.note && <><dt>Catatan</dt><dd className="body-s">{word.note}</dd></>}
        {fam.length > 0 && <><dt>Keluarga {c.chars[firstChar]?.r}</dt><dd className="zl-wordpanel__fam">{fam.map(f => <Hz key={f} t={f} />)}</dd></>}
        {alts.length > 0 && <><dt>Arti lain bentuk ini</dt><dd className="body-s">{alts.map(a => `${a.arti} (Bab ${a.lesson})`).join(' · ')}</dd></>}
        <dt>Sumber</dt><dd className="zl-row-flex zl-gap-1 zl-wrap"><span className="zl-badge zl-badge--outline">Bab {word.lesson}{word.ol !== undefined ? ` · buku Bab ${word.ol}` : ''}</span><SourceBadges src={word.src} /></dd>
        <dt>Status</dt><dd><MasteryBadge id={word.id} /></dd>
      </dl>
      {known && <TraceMeters id={word.id} word={word} />}
      <div className="zl-row-flex zl-gap-2 zl-wrap" style={{ marginTop: 'auto' }}>
        <a className="zl-btn zl-btn--secondary zl-btn--sm" href={`#/dict/word/${encodeURIComponent(word.id)}`}><ArrowSquareOut size={14} />Kartu kata</a>
        {!known
          ? <button className="zl-btn zl-btn--primary zl-btn--sm" onClick={async () => { await introduceWord(word, { writing: writingChars(word) }); toast(`${word.f[0]} masuk antrian latihan`); }}>Tambah ke latihan</button>
          : <button className="zl-btn zl-btn--primary zl-btn--sm" onClick={() => go(`/session?words=${encodeURIComponent(word.id)}`)}><Barbell size={14} />Latih sekarang</button>}
      </div>
    </aside>
  );
}
