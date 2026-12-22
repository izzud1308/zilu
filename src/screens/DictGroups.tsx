// Kamus menurut kelompok: jenis kata, tema, dan "mirip & sekeluarga". The groups are the Hafal decks,
// so the dictionary and the drills always show the same words.
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Cards, MagnifyingGlass, Warning } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { deck, groupDecks, type Deck, type Grouping, type MiripKind } from '../lib/hafal';
import { useProgress } from '../lib/srs';
import type { Word } from '../lib/types';
import { MasteryBadge } from '../components/WordPanel';
import { Empty, Hz, Py, Seg, wordPy } from '../components/ui';

export type DictGrouping = 'daftar' | Exclude<Grouping, 'bab'>;
type View = { by: DictGrouping; mirip: MiripKind; scope: number | null; back: string };
/** Kept while the app is open, so going back from a word returns to the same grouping. */
export const dictView: View = { by: 'daftar', mirip: 'bentuk', scope: null, back: '/dict' };

export const groupHref = (id: string) => `#/dict/group/${encodeURIComponent(id)}`;
const BY: { value: DictGrouping; label: string }[] = [{ value: 'daftar', label: 'Semua kata' }, { value: 'jenis', label: 'Per jenis kata' }, { value: 'tema', label: 'Per tema' }, { value: 'mirip', label: 'Mirip & sekeluarga' }];
const MIRIP: { value: MiripKind; label: string }[] = [{ value: 'bentuk', label: 'Mirip bentuk' }, { value: 'hanzi', label: 'Satu hanzi sama' }, { value: 'radikal', label: 'Satu radikal' }, { value: 'bunyi', label: 'Bunyi mirip' }];
const MIRIP_WHAT: Record<MiripKind, string> = {
  bentuk: 'Hanzi yang sering tertukar karena bentuknya mirip, seperti 買 / 賣 atau 午 / 牛.',
  hanzi: 'Kata yang memakai hanzi yang sama, seperti 球 di 網球, 籃球, dan 足球.',
  radikal: 'Hanzi dengan radikal yang sama, seperti 女 di 她, 媽, dan 姐.',
  bunyi: 'Kata yang bunyinya sama atau hanya beda nada, seperti 買 mǎi / 賣 mài.',
};
const lessonOf = (w: Word) => (w.lesson === 'W' ? 99 : w.lesson as number);
/** Book order for class and theme groups, whatever step order the learner set in Hafal. */
const inBookOrder = (d: Deck) => {
  if (!/^(jk|tm)-/.test(d.id)) return d.words;
  const pos = new Map(content().words.map((w, i) => [w.id, i]));
  return [...d.words].sort((a, b) => lessonOf(a) - lessonOf(b) || pos.get(a.id)! - pos.get(b.id)!);
};
const minWords = (by: DictGrouping) => (by === 'mirip' ? 2 : 1);

export function GroupingBar({ by, onChange }: { by: DictGrouping; onChange: (v: DictGrouping) => void }) {
  return (
    <div className="zl-hf-ask is-large">
      <span className="body-s zl-muted">Tampilkan</span>
      <Seg label="Kelompokkan kamus" value={by} onChange={onChange} options={BY} />
    </div>
  );
}

export function WordRow({ w }: { w: Word }) {
  return (
    <a href={`#/dict/word/${encodeURIComponent(w.id)}`} className="zl-row">
      <Hz t={w.f.join(' / ')} s={w.fs.join(' / ')} className="zl-wordlist__zh" />
      <span className="zl-wordlist__def zl-grow">
        <Py {...wordPy(w)} className="zl-wordlist__py" />
        <span className="body zl-muted zl-wordlist__arti">{w.arti}</span>
      </span>
      <span className="zl-badge zl-badge--outline is-lesson">{w.lesson === 'W' ? 'W' : `Bab ${w.lesson}`}</span>
      <MasteryBadge id={w.id} />
    </a>
  );
}

/** Cards of all groups of one kind; `match` = words found by the search field (null = no search). */
export function GroupGrid({ by, match, q }: { by: Exclude<DictGrouping, 'daftar'>; match: Set<string> | null; q: string }) {
  const c = content();
  const [mirip, setMirip] = useState(dictView.mirip);
  const [scope, setScope] = useState(dictView.scope);
  dictView.mirip = mirip; dictView.scope = scope;
  const all = useMemo(() => groupDecks(by, scope, mirip).map(id => deck(id)).filter(d => d.words.length >= minWords(by)), [by, scope, mirip]);
  const needle = q.trim().toLowerCase();
  const shown = all.filter(d => !match || d.title.toLowerCase().includes(needle) || d.words.some(w => match.has(w.id)));
  return (
    <>
      {by === 'mirip' && (
        <div className="zl-hf-ask is-large">
          <span className="body-s zl-muted">Mirip apanya</span>
          <Seg label="Jenis kemiripan" value={mirip} onChange={setMirip} options={MIRIP} />
          <span className="body-s zl-faint">{MIRIP_WHAT[mirip]}</span>
        </div>
      )}
      <div className="zl-filterbar">
        <button className={`zl-chip ${scope === null ? 'is-active' : ''}`} aria-pressed={scope === null} onClick={() => setScope(null)}>Semua bab</button>
        {c.book.lessons.filter(l => l.n >= 1 && l.n < c.book.lessons.length - 1).map(l => <button key={l.n} className={`zl-chip ${scope === l.n ? 'is-active' : ''}`} aria-pressed={scope === l.n} onClick={() => setScope(l.n)}>Bab 0–{l.n}</button>)}
      </div>
      <p className="body-s zl-faint zl-num">{shown.length} kelompok{match ? ` memuat “${q.trim()}”` : ''}</p>
      <div className="zl-hf-grid">
        {shown.map(d => {
          const ws = inBookOrder(d);
          const first = match ? [...ws.filter(w => match.has(w.id)), ...ws.filter(w => !match.has(w.id))] : ws;
          return (
            <a key={d.id} className="zl-hf-bab" href={groupHref(d.id)}>
              <span className="zl-row-flex zl-gap-2" style={{ justifyContent: 'space-between' }}>
                <span className="title-m"><Hz t={d.title.replace(/ · Bab 0–\d+$/, '')} /></span>
                <span className="body-s zl-muted zl-num">{d.words.length} kata</span>
              </span>
              {d.zh && <span className="zl-zh zl-muted body-s">{d.zh}</span>}
              {by === 'mirip' && mirip === 'bentuk' && d.note && <span className="body-s zl-faint zl-hf-bab__note">{d.note}</span>}
              <span className="zl-hf-bab__preview"><Hz t={first.slice(0, 6).map(w => w.f[0]).join('　')} /></span>
            </a>
          );
        })}
      </div>
      {!shown.length && <Empty icon={<MagnifyingGlass size={20} />} title="Tidak ada kelompok yang cocok." />}
    </>
  );
}

/** Look-alike and radical groups are easier to compare one character at a time. */
function sections(d: Deck, words: Word[]): { ch: string; words: Word[] }[] | null {
  const c = content();
  const m = /^(mr|rd)-(.+?)(?:@\d+)?$/.exec(d.id);
  if (!m) return null;
  const chars = m[1] === 'rd' ? [...new Set(words.flatMap(w => [...w.f[0]]))].filter(ch => c.chars[ch]?.r === m[2])
    : m[2] === 'all' ? [...new Set(c.phonetics.confusables.flatMap(g => g.chars))]
      : c.phonetics.confusables[Number(m[2])]?.chars ?? [];
  return chars.map(ch => ({ ch, words: words.filter(w => w.f[0].includes(ch)) })).filter(s => s.words.length);
}

export function DictGroup({ id }: { id: string }) {
  useProgress();
  useEffect(() => { dictView.back = `/dict/group/${encodeURIComponent(id)}`; }, [id]);
  const d = deck(id);
  const kind = /^(jk|tm|mr|kh|rd|bn)-/.exec(id)?.[1];
  if (!kind || !d.words.length) return <div className="zl-page"><Empty icon={<Warning size={20} />} title="Kelompok tidak ditemukan."><a className="zl-link" href="#/dict">Kembali ke kamus</a></Empty></div>;
  const by = kind === 'jk' ? 'jenis' : kind === 'tm' ? 'tema' : 'mirip';
  const mirip: MiripKind = kind === 'kh' ? 'hanzi' : kind === 'rd' ? 'radikal' : kind === 'bn' ? 'bunyi' : 'bentuk';
  const sc = /@(\d+)$/.exec(id);
  const ids = groupDecks(by, sc ? Number(sc[1]) : null, mirip).filter(x => deck(x).words.length >= minWords(by));
  const at = ids.indexOf(id);
  const words = inBookOrder(d);
  const secs = sections(d, words);
  const near = (i: number) => (at >= 0 && ids[i] ? deck(ids[i]) : null);
  const prev = near(at - 1), next = near(at + 1);
  return (
    <div className="zl-page zl-page--narrow">
      <a href="#/dict" onClick={() => { dictView.by = by; if (by === 'mirip') dictView.mirip = mirip; dictView.scope = sc ? Number(sc[1]) : null; }} className="zl-btn zl-btn--ghost zl-btn--sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft size={14} />{BY.find(x => x.value === by)!.label}</a>
      <header className="zl-pagehead">
        <p className="zl-eyebrow">Kamus · {words.length} kata{d.zh && <> · <span className="zl-zh">{d.zh}</span></>}</p>
        <h1 className="display-m"><Hz t={d.title} /></h1>
        {d.note && <p className="body-l zl-muted"><Hz t={d.note} /></p>}
      </header>
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <a className="zl-btn zl-btn--primary" href={`#/hafal/${encodeURIComponent(id)}`}><Cards size={16} />Hafalkan kelompok ini</a>
      </div>
      {secs
        ? secs.map(s => (
          <section key={s.ch} className="zl-stack zl-gap-2">
            <h2 className="zl-dictgroup__ch"><Hz t={s.ch} /><span className="body-s zl-faint zl-num">{s.words.length} kata</span></h2>
            <div className="zl-panel zl-list zl-wordlist">{s.words.map(w => <WordRow key={w.id} w={w} />)}</div>
          </section>
        ))
        : <div className="zl-panel zl-list zl-wordlist">{words.map(w => <WordRow key={w.id} w={w} />)}</div>}
      {(prev || next) && (
        <nav className="zl-row-flex zl-gap-2 zl-wrap" style={{ justifyContent: 'space-between' }} aria-label="Kelompok lain">
          {prev ? <a className="zl-btn zl-btn--ghost" href={groupHref(prev.id)}><ArrowLeft size={14} /><Hz t={prev.title.replace(/ · Bab 0–\d+$/, '')} /></a> : <span />}
          {next && <a className="zl-btn zl-btn--ghost" href={groupHref(next.id)}><Hz t={next.title.replace(/ · Bab 0–\d+$/, '')} /><ArrowRight size={14} /></a>}
        </nav>
      )}
    </div>
  );
}

/** On a word card: every group the word belongs to, with its nearest relatives. */
export function WordGroups({ w }: { w: Word }) {
  const g = useMemo(() => {
    const has = (ids: string[]) => ids.map(id => deck(id)).filter(d => d.words.some(x => x.id === w.id));
    return {
      chips: [...has(groupDecks('tema', null)), ...has(groupDecks('jenis', null)), ...has(groupDecks('mirip', null, 'radikal'))],
      lines: [...has(groupDecks('mirip', null, 'bentuk').filter(id => id !== 'mr-all')), ...has(groupDecks('mirip', null, 'hanzi')), ...has(groupDecks('mirip', null, 'bunyi'))],
    };
  }, [w]);
  if (!g.chips.length && !g.lines.length) return null;
  return (
    <div className="zl-panel zl-panel--pad zl-stack zl-gap-3">
      <p className="title-s">Kelompok kata ini</p>
      {g.chips.length > 0 && <div className="zl-row-flex zl-gap-1 zl-wrap">{g.chips.map(d => <a key={d.id} className="zl-chip" href={groupHref(d.id)}><Hz t={d.title} /></a>)}</div>}
      {g.lines.map(d => {
        const rest = d.words.filter(x => x.id !== w.id);
        return (
          <p key={d.id} className="body-s zl-dictgroup__line">
            <a className="zl-link" href={groupHref(d.id)}><Hz t={d.title} /></a>{' '}
            {rest.slice(0, 6).map(x => <a key={x.id} className="zl-dictgroup__w" href={`#/dict/word/${encodeURIComponent(x.id)}`} title={`${x.ps[0].join('')} — ${x.arti}`}><Hz t={x.f[0]} s={x.fs[0]} /></a>)}
            {rest.length > 6 && <a className="zl-faint" href={groupHref(d.id)}>+{rest.length - 6}</a>}
          </p>
        );
      })}
    </div>
  );
}
