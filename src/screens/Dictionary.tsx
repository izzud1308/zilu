import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Barbell, MagnifyingGlass, Warning, CheckCircle, Star } from '@phosphor-icons/react';
import { groupDecks, isStarred, toggleStar, useHafal } from '../lib/hafal';
import { content } from '../lib/content';
import { searchAll } from '../components/Palette';
import { mastery, useProgress, introduceWord, traceKey } from '../lib/srs';
import { writingChars } from '../lib/session';
import { useSettings } from '../lib/settings';
import { go } from '../lib/router';
import type { Grammar, Word } from '../lib/types';
import { AudioBtn, Empty, Hz, Py, Ruby, SourceBadges, Switch, toast, useZh } from '../components/ui';
import { MasteryBadge, TraceMeters, family, MASTERY_LABEL } from '../components/WordPanel';
import { StrokeAnim } from '../components/Stroke';
import { dictView, groupHref, GroupGrid, GroupingBar, WordGroups, WordRow } from './DictGroups';

const CLS: Record<string, string> = {
  n: 'kata benda', v: 'kata kerja', vs: 'kata kerja keadaan (sifat)', vst: 'kata kerja keadaan transitif', vaux: 'kata kerja bantu', adv: 'kata keterangan',
  ptc: 'partikel', m: 'kata satuan', num: 'bilangan', det: 'penentu', pron: 'kata ganti', konj: 'kata sambung', prep: 'kata depan',
  frasa: 'frasa', sapaan: 'ungkapan', tempat: 'tempat', nama: 'nama', instruksi: 'instruksi workbook',
};

export function Dictionary({ tab }: { tab: 'words' | 'grammar' | 'hanzi' }) {
  const c = content();
  return (
    <div className="zl-page">
      <header className="zl-pagehead">
        <p className="zl-eyebrow">Kamus · {c.words.length} kata · {c.grammar.length} pola · {Object.keys(c.chars).length} hanzi</p>
        <h1 className="display-l">查一查</h1>
      </header>
      <nav className="zl-tabs" aria-label="Bagian kamus">
        <a href="#/dict" className={`zl-tab ${tab === 'words' ? 'is-active' : ''}`}>Kosakata <span className="zl-tab__count">{c.words.length}</span></a>
        <a href="#/dict/grammar" className={`zl-tab ${tab === 'grammar' ? 'is-active' : ''}`}>Pola grammar <span className="zl-tab__count">{c.grammar.length}</span></a>
        <a href="#/dict/hanzi" className={`zl-tab ${tab === 'hanzi' ? 'is-active' : ''}`}>Keluarga hanzi</a>
      </nav>
      {tab === 'words' ? <WordList /> : tab === 'grammar' ? <GrammarList /> : <HanziMap />}
    </div>
  );
}

function WordList() {
  const c = content();
  const prog = useProgress();
  const [q, setQ] = useState('');
  const [lesson, setLesson] = useState<number | 'W' | 'all'>('all');
  const [m, setM] = useState<'all' | 'baru' | 'sedang' | 'dikuasai'>('all');
  const [by, setBy] = useState(dictView.by);
  dictView.by = by;
  useEffect(() => { dictView.back = '/dict'; }, []);
  const list = useMemo(() => {
    const base = q.trim() ? searchAll(q, 200).filter(h => h.kind === 'word').map(h => (h as { w: Word }).w) : c.words;
    return base.filter(w => by !== 'daftar' || (lesson === 'all' || w.lesson === lesson) && (m === 'all' || mastery(w.id) === m));
  }, [by, q, lesson, m, prog.version, c.words]);
  return (
    <div className="zl-stack zl-gap-4" style={{ marginTop: 20 }}>
      <div className="zl-searchfield">
        <MagnifyingGlass size={20} className="zl-faint" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Cari hanzi, pinyin (mai3 / mǎi) atau arti" aria-label="Cari kosakata" />
      </div>
      <GroupingBar by={by} onChange={setBy} />
      {by !== 'daftar' ? <GroupGrid key={by} by={by} match={q.trim() ? new Set(list.map(w => w.id)) : null} q={q} /> : <>
      <div className="zl-filterbar">
        <button className={`zl-chip ${lesson === 'all' ? 'is-active' : ''}`} onClick={() => setLesson('all')}>Semua</button>
        {c.book.lessons.map(l => <button key={l.n} className={`zl-chip ${lesson === l.n ? 'is-active' : ''}`} onClick={() => setLesson(l.n)}>Bab {l.n}</button>)}
        <button className={`zl-chip ${lesson === 'W' ? 'is-active' : ''}`} onClick={() => setLesson('W')}>Instruksi workbook</button>
      </div>
      <div className="zl-filterbar">
        {(['all', 'baru', 'sedang', 'dikuasai'] as const).map(x => <button key={x} className={`zl-chip ${m === x ? 'is-active' : ''}`} onClick={() => setM(x)}>{x === 'all' ? 'Semua status' : MASTERY_LABEL[x]}</button>)}
      </div>
      <p className="body-s zl-faint zl-num">{list.length} kata</p>
      <div className="zl-panel zl-list zl-wordlist">
        {list.slice(0, 400).map(w => (
          <WordRow key={w.id} w={w} />
        ))}
        {!list.length && <div style={{ padding: 20 }}><Empty icon={<MagnifyingGlass size={20} />} title="Tidak ada kata yang cocok." /></div>}
      </div>
      </>}
    </div>
  );
}

export function WordCard({ id }: { id: string }) {
  const c = content();
  const prog = useProgress();
  const s = useSettings();
  const z = useZh();
  const w = c.wordById.get(decodeURIComponent(id));
  const [py, setPy] = useState(true);
  if (!w) return <div className="zl-page"><Empty icon={<Warning size={20} />} title="Kata tidak ditemukan."><a className="zl-link" href="#/dict">Kembali ke kamus</a></Empty></div>;
  const chars = [...new Set([...w.f[0]])];
  const examples = c.sentences.filter(x => x.tokens.some(t => t.w === w.id)).slice(0, 6);
  const homos = c.phonetics.homophones.find(h => h.ids.includes(w.id))?.ids.filter(i => i !== w.id).map(i => c.wordById.get(i)!).filter(Boolean) ?? [];
  const pairs = c.phonetics.minimalPairs.find(m => m.groups.some(g => g.ids.includes(w.id)));
  const conf = c.phonetics.confusables.filter(g => chars.some(ch => g.chars.includes(ch)));
  const poly = c.phonetics.polyphones.filter(p => chars.includes(p.c));
  const known = prog.words.has(w.id);
  const sameForm = (c.byForm.get(w.f[0]) ?? []).filter(x => x.id !== w.id);
  return (
    <div className="zl-page">
      <a href={`#${dictView.back}`} className="zl-btn zl-btn--ghost zl-btn--sm" style={{ marginBottom: 12 }}><ArrowLeft size={14} />{dictView.back === '/dict' ? 'Kamus' : 'Kembali ke kelompok'}</a>
      <div className="zl-wordcard">
        <section className="zl-wordcard__main">
          <div className="zl-row-flex zl-gap-1 zl-wrap"><span className="zl-badge zl-badge--outline">{w.lesson === 'W' ? 'Instruksi workbook' : `Bab ${w.lesson}`}</span><span className="zl-badge zl-badge--outline">{CLS[w.cls] ?? w.cls}</span><SourceBadges src={w.src} /><MasteryBadge id={w.id} /><StarToggle id={w.id} /></div>
          <Hz t={w.f.join(' / ')} s={w.fs.join(' / ')} className="zl-wordcard__zh" />
          {s.script === 'trad' && w.fs[0] !== w.f[0] && <span className="body-s zl-faint">Sederhana: <span className="zl-zh">{w.fs.join(' / ')}</span></span>}
          {s.script === 'simp' && w.fs[0] !== w.f[0] && <span className="body-s zl-faint">Tradisional: <span className="zl-zh">{w.f.join(' / ')}</span></span>}
          <span className="zl-row-flex zl-gap-2">{w.ps.map((p, i) => <Py key={i} py={p} tones={w.tones[i]} className="title-l" />)}<AudioBtn text={w.f[0]} size="md" /></span>
          <p className="display-m zl-wordcard__arti">{w.arti}</p>
          {w.m && <p className="body-l">Kata satuan: {w.m.map(m => <span key={m} className="zl-zh zl-wordcard__m">{z(`一${m}${w.f[0]}`)}</span>)}</p>}
          {w.note && <p className="body zl-muted">{w.note}</p>}
          {w.ol !== undefined && <p className="body-s zl-faint">Diajarkan lebih awal di slide kelas; buku memperkenalkannya di Bab {w.ol}.</p>}
          <div className="zl-row-flex zl-gap-2 zl-wrap">
            {w.lesson !== 'W' && (known
              ? <button className="zl-btn zl-btn--primary" onClick={() => go(`/session?words=${encodeURIComponent(w.id)}`)}><Barbell size={16} />Latih sekarang</button>
              : <button className="zl-btn zl-btn--primary" onClick={async () => { await introduceWord(w, { writing: writingChars(w) }); toast('Masuk antrian latihan'); }}>Tambah ke latihan</button>)}
          </div>
          {sameForm.length > 0 && <div className="zl-callout"><p className="title-s">Bentuk yang sama, arti lain</p>{sameForm.map(x => <a key={x.id} className="zl-link body" href={`#/dict/word/${encodeURIComponent(x.id)}`} style={{ display: 'block' }}>{x.arti} (Bab {x.lesson})</a>)}</div>}
          <section className="zl-stack zl-gap-3">
            <div className="zl-row-flex zl-gap-3"><h2 className="title-m">Contoh kalimat</h2><Switch checked={py} onChange={setPy} label="Pinyin" /></div>
            {examples.length ? examples.map(x => (
              <div key={x.id} className="zl-example">
                <p className="zl-example__zh">{x.tokens.map((t, i) => t.p ? <span key={i} className="zl-zh">{z(t.t, t.ts)}</span> : <Ruby key={i} tok={t} pinyin={py} className={t.w === w.id ? 'zl-example__target' : ''} />)} <AudioBtn text={x.zh} /></p>
                <p className="body-s zl-muted">{x.tr} {x.src.startsWith('t:') && <a className="zl-link" href={`#/read/${x.src.slice(2)}`}>dari bacaan</a>}</p>
              </div>
            )) : <p className="body-s zl-faint">Belum ada contoh kalimat untuk kata ini.</p>}
          </section>
        </section>
        <aside className="zl-wordcard__side">
          {known && <div className="zl-panel zl-panel--pad"><p className="title-s" style={{ marginBottom: 12 }}>Jejak ingatan</p><TraceMeters id={w.id} word={w} /></div>}
          <div className="zl-panel zl-panel--pad zl-stack zl-gap-3">
            <p className="title-s">Hanzi</p>
            <div className="zl-row-flex zl-gap-3 zl-wrap">{chars.map(ch => <div key={ch} className="zl-stack zl-gap-1" style={{ alignItems: 'center' }}>{c.chars[ch]?.stroke ? <StrokeAnim ch={ch} size={110} /> : <Hz t={ch} className="zl-wordcard__bigch" />}<span className="body-s zl-faint">{c.chars[ch]?.r ? `radikal ${c.chars[ch].r}` : ''}{c.chars[ch]?.w !== undefined ? ` · tulis Bab ${c.chars[ch].w}` : ''}</span></div>)}</div>
            {chars.map(ch => { const f = family(ch, 12); return f.length ? <p key={ch} className="body-s"><span className="zl-muted">Keluarga {c.chars[ch]?.r}:</span> {f.map(x => <Hz key={x} t={x} className="zl-fam" />)}</p> : null; })}
          </div>
          {(homos.length > 0 || pairs || conf.length > 0 || poly.length > 0) && (
            <div className="zl-panel zl-panel--pad zl-stack zl-gap-2">
              <p className="title-s">Jangan tertukar</p>
              {homos.length > 0 && <p className="body-s"><span className="zl-muted">Homofon:</span> {homos.map(h => <a key={h.id} className="zl-link" href={`#/dict/word/${encodeURIComponent(h.id)}`}><Hz t={h.f[0]} /> ({h.arti})</a>).reduce((a, b) => <>{a} · {b}</>)}</p>}
              {pairs && <p className="body-s"><span className="zl-muted">Beda nada:</span> {pairs.groups.map(g => { const x = c.wordById.get(g.ids[0])!; return <span key={g.py}><Hz t={x.f[0]} /> <Py py={x.ps[0]} tones={x.tones[0]} /> ({x.arti}) </span>; })}</p>}
              {conf.map(g => <p key={g.chars.join('')} className="body-s"><span className="zl-muted">Mirip bentuk:</span> <Hz t={g.chars.join(' ')} /> — {g.note}</p>)}
              {poly.map(p => <p key={p.c} className="body-s"><span className="zl-muted">Lafal ganda {p.c}:</span> {p.r.map(r => `${r.py} (${r.words.map(id => c.wordById.get(id)?.f[0]).join('、')})`).join(' · ')}</p>)}
            </div>
          )}
          <WordGroups w={w} />
        </aside>
      </div>
    </div>
  );
}

// ---------------- grammar ----------------
function GrammarList() {
  const c = content();
  const prog = useProgress();
  return (
    <div className="zl-stack zl-gap-6" style={{ marginTop: 20 }}>
      {c.book.lessons.filter(l => c.grammar.some(g => g.lesson === l.n)).map(l => (
        <section key={l.n}>
          <div className="zl-section-title"><h2>Bab {l.n}</h2><Hz t={l.zh} className="zl-faint body" /></div>
          <div className="zl-panel zl-list">
            {c.grammar.filter(g => g.lesson === l.n).map(g => (
              <a key={g.id} href={`#/dict/grammar/${g.id}`} className="zl-row">
                <span className="zl-stack zl-grow"><span className="title-s">{g.title}</span><span className="body-s zl-muted zl-zh">{g.pattern.join(' · ')}</span></span>
                {prog.traces.has(traceKey(g.id, 'G')) && <CheckCircle size={16} className="zl-faint" />}
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** "S + 在 + Tempat + V" → coloured slots. */
function Formula({ p }: { p: string }) {
  const parts = p.split(/\s*\+\s*/);
  return (
    <span className="zl-formula">
      {parts.map((x, i) => {
        const han = /[\u3400-\u9fff]/.test(x) && !/[A-Za-z]/.test(x.replace(/[（）()]/g, ''));
        return <span key={i} className={`zl-formula__slot ${han ? 'is-zh' : 'is-var'}`}><Hz t={x} /></span>;
      })}
    </span>
  );
}

export function GrammarCard({ id }: { id: string }) {
  const c = content();
  const g = c.grammarById.get(id);
  const z = useZh();
  const [py, setPy] = useState(false);
  const [showDrills, setShowDrills] = useState(false);
  if (!g) return <div className="zl-page"><Empty icon={<Warning size={20} />} title="Pola tidak ditemukan."><a className="zl-link" href="#/dict/grammar">Daftar pola</a></Empty></div>;
  const texts = c.texts.filter(t => t.grammar.includes(g.id));
  const sameLesson = c.grammar.filter(x => x.lesson === g.lesson);
  const idx = sameLesson.findIndex(x => x.id === g.id);
  const related = relatedPatterns(g);
  return (
    <div className="zl-page zl-page--reading">
      <a href="#/dict/grammar" className="zl-btn zl-btn--ghost zl-btn--sm" style={{ marginBottom: 12 }}><ArrowLeft size={14} />Pola grammar</a>
      <p className="zl-eyebrow">Kartu pola · Bab {g.lesson} · {idx + 1} dari {sameLesson.length}</p>
      <h1 className="display-l">{g.title}</h1>
      <div className="zl-formulas">{g.pattern.map(p => <Formula key={p} p={p} />)}</div>
      <p className="body-l"><b>Fungsi.</b> {g.fungsi}</p>
      <div className="zl-prose">{g.penjelasan.split('\n').filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}</div>
      <section className="zl-stack zl-gap-3">
        <div className="zl-row-flex zl-gap-3"><h2 className="title-m">Contoh</h2><Switch checked={py} onChange={setPy} label="Pinyin" /></div>
        {g.contoh.map((x, i) => (
          <div key={i} className="zl-example">
            <p className="zl-example__zh">{x.tokens ? x.tokens.map((t, k) => t.p ? <span key={k} className="zl-zh">{z(t.t, t.ts)}</span> : <Ruby key={k} tok={t} pinyin={py} />) : <Hz t={x.zh} />} <AudioBtn text={x.zh.replace('——', '。')} /></p>
            <p className="body-s zl-muted">{x.id}</p>
          </div>
        ))}
      </section>
      {g.bandingkan && <div className="zl-callout"><p className="title-s">Jangan tertukar</p><p className="body">{renderMixed(g.bandingkan)}</p></div>}
      {g.kesalahan && g.kesalahan.length > 0 && (
        <section className="zl-stack zl-gap-2">
          <h2 className="title-m">Kesalahan umum</h2>
          {g.kesalahan.map((k, i) => (
            <div key={i} className="zl-mistake">
              <p><span className="zl-badge zl-badge--bad">Salah</span> <Hz t={k.salah} className="zl-strike" /></p>
              <p><span className="zl-badge zl-badge--ok">Benar</span> <Hz t={k.benar} /></p>
              <p className="body-s zl-muted">{k.alasan}</p>
            </div>
          ))}
        </section>
      )}
      {related.length > 0 && <p className="body-s"><span className="zl-muted">Pola terkait:</span> {related.map(r => <a key={r.id} className="zl-link" href={`#/dict/grammar/${r.id}`} style={{ marginRight: 10 }}>{r.title} (Bab {r.lesson})</a>)}</p>}
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <button className="zl-btn zl-btn--primary zl-btn--lg" onClick={() => go(`/session?grammar=${g.id}`)}><Barbell size={16} />Drill pola ini</button>
        <button className="zl-btn zl-btn--secondary zl-btn--lg" onClick={() => setShowDrills(!showDrills)}>{showDrills ? 'Sembunyikan' : 'Lihat'} soal drill</button>
      </div>
      {showDrills && <ol className="zl-stack zl-gap-2 body">{g.drill.map((d, i) => <li key={i}>{i + 1}. {d.type === 'susun' ? <>Susun: <Hz t={d.kata.join(' / ')} /></> : <Hz t={d.soal} />} → <Hz t={d.jawab} className="zl-faint" /></li>)}</ol>}
      {texts.length > 0 && <section><h2 className="title-m" style={{ marginBottom: 8 }}>Muncul di bacaan</h2><div className="zl-row-flex zl-gap-2 zl-wrap">{texts.map(t => <a key={t.id} className="zl-chip" href={`#/read/${t.id}`}><Hz t={t.title} s={t.titleS} /></a>)}</div></section>}
    </div>
  );
}

function renderMixed(s: string) {
  // highlight hanzi runs in explanatory text so they follow the script setting
  const parts = s.split(/([\u3400-\u9fff，。？！、…]+)/);
  return parts.map((p, i) => /[\u3400-\u9fff]/.test(p) ? <Hz key={i} t={p} /> : <span key={i}>{p}</span>);
}

/** Patterns easily confused with this one (same particle, or explicitly compared). */
export function relatedPatterns(g: Grammar) {
  const c = content();
  const keys = ['吧', '的', '得', '了', '會', '可以', '在', '有', '都', '也', '要'];
  const mine = keys.filter(k => g.pattern.join('').includes(k) || g.title.includes(k));
  return c.grammar.filter(x => x.id !== g.id && mine.some(k => x.pattern.join('').includes(k) || x.title.includes(k))).slice(0, 4);
}

// ---------------- hanzi family map ----------------
function HanziMap() {
  const c = content();
  const z = useZh();
  const mirip = useMemo(() => new Set([...groupDecks('mirip', null, 'bentuk'), ...groupDecks('mirip', null, 'radikal')]), []);
  const groups = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const [ch, i] of Object.entries(c.chars)) if (i.r && i.first !== undefined) { if (!m.has(i.r)) m.set(i.r, []); m.get(i.r)!.push(ch); }
    return [...m.entries()].filter(([, v]) => v.length >= 3).sort((a, b) => b[1].length - a[1].length);
  }, [c.chars]);
  return (
    <div className="zl-stack zl-gap-6" style={{ marginTop: 20 }}>
      <p className="body zl-muted">Hanzi dari Bab 0–8 dikelompokkan menurut radikalnya. Hanzi bergaris bawah ada di buku latihan menulis (漢字習寫本). Ketuk hanzi untuk membuka kata pertamanya.</p>
      <section>
        <h2 className="title-m" style={{ marginBottom: 8 }}>Hanzi yang mirip bentuknya</h2>
        <div className="zl-panel zl-list">
          {c.phonetics.confusables.map((g, i) => <a key={g.chars.join('')} href={mirip.has(`mr-${i}`) ? groupHref(`mr-${i}`) : undefined} className="zl-row"><span className="zl-zh zl-confgroup">{g.chars.map(ch => z(ch)).join(' ')}</span><span className="body-s zl-muted zl-grow">{g.note}</span></a>)}
        </div>
      </section>
      <section>
        <h2 className="title-m" style={{ marginBottom: 8 }}>Keluarga radikal</h2>
        <div className="zl-famgrid">
          {groups.map(([r, chs]) => (
            <div key={r} className="zl-panel zl-panel--pad zl-famcard">
              {mirip.has(`rd-${r}`) ? <a className="zl-famcard__r zl-zh" href={groupHref(`rd-${r}`)} title="Lihat semua kata">{z(r)}</a> : <span className="zl-famcard__r zl-zh">{z(r)}</span>}
              <div className="zl-famcard__chars">
                {chs.sort((a, b) => (c.chars[a].first ?? 9) - (c.chars[b].first ?? 9)).map(ch => {
                  const w = c.words.find(x => x.f[0] === ch) ?? c.words.find(x => x.f[0].includes(ch));
                  return <a key={ch} href={w ? `#/dict/word/${encodeURIComponent(w.id)}` : undefined} className={`zl-zh ${c.chars[ch].w !== undefined ? 'is-writing' : ''}`} title={w?.arti}>{z(ch)}</a>;
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function StarToggle({ id }: { id: string }) {
  useHafal();
  const on = isStarred(id);
  return <button className={`zl-badge zl-badge--outline zl-hf-star ${on ? 'is-on' : ''}`} style={{ cursor: 'pointer' }} onClick={() => { toggleStar(id); toast(on ? 'Bintang dihapus.' : 'Masuk dek Berbintang di Hafal Hanzi.'); }} aria-pressed={on}><Star size={12} weight={on ? 'fill' : 'regular'} />{on ? 'Berbintang' : 'Bintangi'}</button>;
}
