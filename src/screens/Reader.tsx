import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Flag, Pause, Play, SpeakerHigh, CheckCircle, BookOpenText, Barbell, TextAa, Headphones, Eye, SkipBack, SkipForward, ArrowCounterClockwise } from '@phosphor-icons/react';
import { content, loadText } from '../lib/content';
import { getSettings, useSettings, setSettings } from '../lib/settings';
import { mastery, recordLookup, useProgress, introduceWord } from '../lib/srs';
import { readability, writingChars } from '../lib/session';
import { speak, speakQueue } from '../lib/speech';
import { db } from '../lib/db';
import { go } from '../lib/router';
import { gradeHanzi, gradeTranslation, normHanzi } from '../lib/grade';
import type { Question, Text, TextMeta, Tok } from '../lib/types';
import { AudioBtn, Empty, Hz, Py, Ruby, Seg, Switch, pct, toast, useMedia, useZh } from '../components/ui';
import { WordPanel } from '../components/WordPanel';

export const GENRE: Record<string, string> = {
  dialog: 'Dialog', narasi: 'Narasi', deskripsi: 'Deskripsi', pesan: 'Pesan LINE', catatan: 'Catatan harian', realia: 'Realia',
  iklan: 'Iklan', menu: 'Menu', jadwal: 'Jadwal', surat: 'Surat', cerita: 'Cerita bersambung', ulangan: 'Teks ulangan', panjang: 'Cerita panjang',
};
export const LEVEL = ['', 'Pendek', 'Sedang', 'Panjang'];
/** Rough listening time at the default speech rate (about 3 hanzi per second, plus pauses between lines). */
export const listenMinutes = (chars: number, lines = 0, rate = getSettings().speechRate) => Math.max(1, Math.round((chars / (3 * rate) + lines * 0.45) / 60));

// ---------------- library ----------------
export function Library() {
  const c = content();
  const prog = useProgress();
  const z = useZh();
  const [lesson, setLesson] = useState<number | 'all'>('all');
  const [genre, setGenre] = useState<string>('all');
  const [read, setRead] = useState<Set<string>>(new Set());
  useEffect(() => { db.texts.toArray().then(r => setRead(new Set(r.filter(x => x.completedAt).map(x => x.textId)))).catch(() => {}); }, []);
  const texts = c.texts.filter(t => (lesson === 'all' || t.lesson === lesson) && (genre === 'all' || t.genre === genre));
  const genres = [...new Set(c.texts.map(t => t.genre))];
  const series = c.texts.filter(t => t.series).sort((a, b) => a.lesson - b.lesson);
  const longs = c.texts.filter(t => t.genre === 'panjang' && (lesson === 'all' || t.lesson === lesson)).sort((a, b) => a.lesson - b.lesson);
  void prog;
  return (
    <div className="zl-page">
      <header className="zl-pagehead">
        <p className="zl-eyebrow">Perpustakaan · {c.texts.length} bacaan orisinal</p>
        <h1 className="display-l">讀一讀</h1>
        <p className="body-l zl-muted">Semua bacaan ditulis khusus untuk 字路, hanya memakai kosakata sampai bab yang tertera. Persentase menunjukkan berapa bagian teks yang sudah bisa kamu baca.</p>
      </header>
      <div className="zl-filterbar">
        <button className={`zl-chip ${lesson === 'all' ? 'is-active' : ''}`} onClick={() => setLesson('all')}>Semua bab</button>
        {c.book.lessons.map(l => <button key={l.n} className={`zl-chip ${lesson === l.n ? 'is-active' : ''}`} onClick={() => setLesson(l.n)}>Bab {l.n}</button>)}
      </div>
      <div className="zl-filterbar">
        <button className={`zl-chip ${genre === 'all' ? 'is-active' : ''}`} onClick={() => setGenre('all')}>Semua jenis</button>
        {genres.map(g => <button key={g} className={`zl-chip ${genre === g ? 'is-active' : ''}`} onClick={() => setGenre(g)}>{GENRE[g] ?? g}</button>)}
      </div>
      {longs.length > 0 && genre === 'all' && (
        <section className="zl-series">
          <div className="zl-section-title"><h2>Cerita panjang · latihan baca & dengar</h2><span className="zl-faint body-s">satu per bab · bisa didengar dulu tanpa teks</span></div>
          <div className="zl-series__track">
            {longs.map(t => (
              <a key={t.id} href={`#/read/${t.id}`} className={`zl-series__ep ${read.has(t.id) ? 'is-read' : ''}`}>
                <span className="zl-eyebrow">Bab {t.lesson} · {t.chars} 字 · ±{listenMinutes(t.chars, t.lines)} mnt audio</span>
                <span className="zl-zh title-m">{z(t.title, t.titleS)}</span>
                <span className="body-s zl-muted">{t.titleId}</span>
              </a>
            ))}
          </div>
        </section>
      )}
      {series.length > 0 && lesson === 'all' && genre === 'all' && (
        <section className="zl-series">
          <div className="zl-section-title"><h2>Cerita bersambung</h2><span className="zl-faint body-s">{series.length} episode</span></div>
          <div className="zl-series__track">
            {series.map((t, i) => (
              <a key={t.id} href={`#/read/${t.id}`} className={`zl-series__ep ${read.has(t.id) ? 'is-read' : ''}`}>
                <span className="zl-eyebrow">Ep. {i + 1} · Bab {t.lesson}</span>
                <span className="zl-zh title-m">{z(t.title, t.titleS)}</span>
                <span className="body-s zl-muted">{t.titleId}</span>
              </a>
            ))}
          </div>
        </section>
      )}
      {texts.length === 0 ? <Empty icon={<BookOpenText size={20} />} title="Belum ada bacaan untuk filter ini." /> : (
        <div className="zl-textgrid">
          {texts.map(t => <TextCard key={t.id} t={t} done={read.has(t.id)} />)}
        </div>
      )}
    </div>
  );
}

function TextCard({ t, done }: { t: TextMeta; done: boolean }) {
  const z = useZh();
  const r = readability(null, t);
  return (
    <a href={`#/read/${t.id}`} className="zl-textcard">
      <span className="zl-row-flex zl-gap-1 zl-wrap">
        <span className="zl-badge zl-badge--outline">Bab {t.lesson}</span>
        <span className="zl-badge zl-badge--original">{GENRE[t.genre] ?? t.genre}</span>
        {t.mode === 'expanded' && <span className="zl-badge zl-badge--expanded">Expanded</span>}
        {done && <span className="zl-badge zl-badge--ok"><CheckCircle size={13} weight="fill" />Selesai</span>}
      </span>
      <span className="zl-textcard__title zl-zh">{z(t.title, t.titleS)}</span>
      <span className="body-s zl-muted">{t.titleId}</span>
      <span className="zl-textcard__meta body-s zl-faint zl-num">{t.chars} 字 · {LEVEL[t.level]} · terbaca ±{pct(r)}</span>
    </a>
  );
}

// ---------------- reader ----------------
type Sel = { line: number; tok: number } | null;

export function Reader({ id }: { id: string }) {
  const c = content();
  const s = useSettings();
  const prog = useProgress();
  const z = useZh();
  const [text, setText] = useState<Text | null>(null);
  const [err, setErr] = useState(false);
  const [sel, setSel] = useState<Sel>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [showTr, setShowTr] = useState<Set<number>>(new Set());
  const [listen, setListen] = useState(false); // mode dengar: text hidden until revealed
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [style, setStyle] = useState<'penuh' | 'kalimat'>('penuh'); // mode dengar: whole story like an audiobook, or line by line
  const [pos, setPos] = useState(0); // line the full-story player is at (resume point)
  const [heard, setHeard] = useState(false); // the whole story was played to the end
  const stopRef = useRef<() => void>(() => {});
  const wide = useMedia('(min-width: 1024px)');
  const meta = c.texts.find(t => t.id === id);

  useEffect(() => {
    loadText(id).then(t => { setText(t); db.texts.get(id).then(row => db.texts.put({ textId: id, opened: Date.now(), lookups: row?.lookups ?? 0, completedAt: row?.completedAt, score: row?.score })).catch(() => {}); }).catch(() => setErr(true));
    return () => stopRef.current();
  }, [id]);

  const score = useMemo(() => (text ? readability(text) : 0), [text, prog.version]);
  if (err || !meta) return <div className="zl-page"><Empty icon={<BookOpenText size={20} />} title="Bacaan tidak ditemukan."><a className="zl-link" href="#/read">Kembali ke perpustakaan</a></Empty></div>;
  if (!text) return <div className="zl-page"><p className="zl-muted">Memuat bacaan…</p></div>;

  const selTok: Tok | undefined = sel ? text.lines[sel.line].tokens[sel.tok] : undefined;
  const selWord = selTok?.w ? c.wordById.get(selTok.w) : undefined;
  const gloss = sel && selTok ? text.lines[sel.line].gloss?.[selTok.t] ?? text.baru[selTok.t] : undefined;

  const playFrom = (start: number) => {
    stopRef.current();
    stopRef.current = speakQueue(text.lines.slice(start).map(l => ({ text: l.zh, pause: 450 })), i => { setPlaying(start + i); setPos(start + i); document.getElementById(`ln-${start + i}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, () => { setPlaying(null); if (start + text.lines.length - start >= text.lines.length) { setPos(0); setHeard(true); } });
  };
  const pause = () => { stopRef.current(); setPlaying(null); };
  const full = listen && style === 'penuh';
  const playAll = () => {
    if (playing !== null) { stopRef.current(); setPlaying(null); return; }
    playFrom(0);
  };
  const reveal = (li: number) => setShown(p => new Set(p).add(li));
  const tap = (li: number, ti: number) => {
    const t = text.lines[li].tokens[ti];
    setSel({ line: li, tok: ti });
    if (t.w) { recordLookup(t.w); db.texts.where('textId').equals(id).modify(r => { r.lookups = (r.lookups ?? 0) + 1; }).catch(() => {}); }
  };
  const tokClass = (t: Tok) => {
    if (t.nw) return 'zl-m-new';
    if (!s.status || !t.w || t.n) return '';
    const m = mastery(t.w);
    return m === 'sedang' ? 'zl-m-sedang' : '';
  };
  const newWords = Object.entries(text.baru);
  const wordsInText = [...new Set(text.lines.flatMap(l => l.tokens).filter(t => t.w && !t.n).map(t => t.w!))];

  return (
    <div className="zl-viewer">
      {wide && (
        <nav className="zl-viewer__rail" aria-label="Bagian bacaan">
          <a href="#/read" className="zl-btn zl-btn--ghost zl-btn--sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft size={14} />Perpustakaan</a>
          <div className="zl-stack zl-gap-1">
            <span className="zl-eyebrow">Keterbacaan untukmu</span>
            <span className="display-m zl-num">{pct(score)}</span>
            <div className="zl-progress"><span style={{ width: pct(score) }} /></div>
          </div>
          <ol className="zl-rail__lines">
            {text.lines.map((l, i) => (
              <li key={i}><a href={`#/read/${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`ln-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} className={playing === i ? 'is-active' : ''}><span className="zl-num zl-faint">{i + 1}</span> {listen && (full || !shown.has(i)) ? <span className="zl-faint">kalimat {i + 1}</span> : <span className="zl-zh">{z(l.zh, l.zhs).slice(0, 10)}…</span>}</a></li>
            ))}
          </ol>
          {newWords.length > 0 && <div className="zl-stack zl-gap-2"><span className="zl-eyebrow">Kata baru (Expanded)</span>{newWords.map(([w, a]) => <span key={w} className="body-s"><span className="zl-zh zl-m-new">{z(w)}</span> {a}</span>)}</div>}
        </nav>
      )}
      <article className="zl-viewer__stage">
        {!wide && <a href="#/read" className="zl-btn zl-btn--ghost zl-btn--sm" style={{ marginBottom: 8, alignSelf: 'flex-start' }}><ArrowLeft size={14} />Perpustakaan</a>}
        <header className="zl-reader__head">
          <span className="zl-row-flex zl-gap-1 zl-wrap">
            <span className="zl-badge zl-badge--outline">Bab {text.lesson}</span>
            <span className="zl-badge zl-badge--original">Bacaan orisinal · {GENRE[text.genre] ?? text.genre}</span>
            {text.mode === 'expanded' && <span className="zl-badge zl-badge--expanded">Expanded · {newWords.length} kata baru</span>}
            <span className="zl-badge zl-badge--outline zl-num">{text.chars} 字</span>
            {!wide && <span className="zl-badge zl-badge--book zl-num">Terbaca {pct(score)}</span>}
          </span>
          <h1 className="display-l zl-zh">{z(text.title, text.titleS)}</h1>
          <p className="body-l zl-muted">{text.titleId}</p>
        </header>
        <div className="zl-reader__toolbar" role="toolbar" aria-label="Pengaturan baca">
          <Switch checked={listen} onChange={v => { pause(); setListen(v); setShown(new Set()); }} label="Mode dengar" />
          {listen && <Seg label="Cara mendengar" value={style} onChange={v => { pause(); setStyle(v); }} options={[{ value: 'penuh', label: 'Satu cerita penuh' }, { value: 'kalimat', label: 'Per kalimat' }]} />}
          <Switch checked={s.pinyin} onChange={v => setSettings({ pinyin: v })} label="Pinyin" />
          <Switch checked={s.translation} onChange={v => setSettings({ translation: v })} label="Terjemahan" />
          <Switch checked={s.status} onChange={v => setSettings({ status: v })} label="Status kata" />
          <span className="zl-reader__toolsep" />
          <Seg label="Kecepatan audio" value={s.speechRate} onChange={v => setSettings({ speechRate: v })} options={[{ value: 0.6, label: '0,6×' }, { value: 0.8, label: '0,8×' }, { value: 1, label: '1×' }]} />
          <span className="zl-row-flex zl-gap-1" aria-label="Ukuran huruf">
            <TextAa size={16} className="zl-faint" />
            <input type="range" min={20} max={36} step={2} value={s.readerSize} onChange={e => setSettings({ readerSize: Number(e.target.value) })} aria-label="Ukuran hanzi" />
          </span>
          {!full && <button className="zl-btn zl-btn--secondary zl-btn--sm" onClick={playAll}>{playing !== null ? <><Pause size={14} />Berhenti</> : <><Play size={14} />Putar semua</>}</button>}
        </div>
        {text.genre === 'panjang' && !listen && <p className="zl-reader__hint body-s"><Headphones size={16} /> Latih listening: nyalakan <button className="zl-link" onClick={() => setListen(true)}>Mode dengar</button>, putar ceritanya tanpa melihat teks, lalu buka kalimat yang belum tertangkap.</p>}
        {listen && !full && <p className="zl-reader__hint body-s"><Headphones size={16} /> Mode dengar: teks disembunyikan. Tekan <b>Putar semua</b> atau dengarkan per kalimat, lalu ketuk <b>Tampilkan</b>. {shown.size}/{text.lines.length} kalimat dibuka · <button className="zl-link" onClick={() => setShown(new Set(text.lines.map((_, i) => i)))}>Tampilkan semua</button></p>}
        {s.status && !listen && <p className="zl-reader__legend body-s zl-faint"><span className="zl-m-sedang">putus-putus</span> = sedang dipelajari (pensil) · {newWords.length > 0 && <><span className="zl-m-new">stabilo</span> = kata baru · </>}tanpa tanda = dikuasai atau belum dikenalkan. Ketuk kata untuk melihat artinya.</p>}
        {full && <StoryPlayer text={text} playing={playing} pos={pos} heard={heard} rate={s.speechRate}
          onPlay={() => playFrom(playing === null ? pos : pos)} onPause={pause}
          onSeek={(i) => playFrom(Math.max(0, Math.min(text.lines.length - 1, i)))}
          onRestart={() => { setHeard(false); playFrom(0); }}
          onShowText={() => { pause(); setListen(false); }}
          onReadAlong={() => { const at = playing ?? pos; setListen(false); setTimeout(() => playFrom(at), 50); }} />}
        {!full && <div className={`zl-reader__body ${text.genre === 'dialog' || text.genre === 'pesan' ? 'is-dialog' : ''}`} lang={s.script === 'trad' ? 'zh-Hant' : 'zh-Hans'}>
          {text.lines.map((l, li) => (
            <div key={li} id={`ln-${li}`} className={`zl-line ${playing === li ? 'is-playing' : ''} ${l.s ? 'has-speaker' : ''}`}>
              {l.s && <span className="zl-line__speaker zl-zh">{z(l.s)}</span>}
              <div className="zl-line__main">
                {listen && !shown.has(li) ? (
                  <p className="zl-line__zh zl-line--masked">
                    <button className="zl-btn zl-btn--secondary zl-btn--sm" onClick={() => { stopRef.current(); stopRef.current = speakQueue([{ text: l.zh }], () => setPlaying(li), () => setPlaying(null)); }} aria-label={`Dengar kalimat ${li + 1}`}><SpeakerHigh size={16} />Kalimat {li + 1}</button>
                    <span className="zl-line__mask" aria-hidden="true">{'●'.repeat(Math.min(18, Math.max(3, Math.round(l.zh.length / 2))))}</span>
                    <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => playFrom(li)}><Play size={14} />Dari sini</button>
                    <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => reveal(li)}><Eye size={14} />Tampilkan</button>
                  </p>
                ) : <>
                <p className="zl-line__zh">
                  {l.tokens.map((t, ti) => t.p
                    ? <span key={ti} className="zl-punct">{s.script === 'simp' ? t.ts ?? t.t : t.t}</span>
                    : <Ruby key={ti} tok={t} pinyin={s.pinyin} className={tokClass(t)} active={sel?.line === li && sel.tok === ti} onClick={() => tap(li, ti)} />)}
                  <span className="zl-line__tools">
                    <button className="zl-btn zl-btn--ghost zl-btn--icon zl-btn--sm" aria-label="Dengar kalimat" onClick={() => { speak(l.zh); }}><SpeakerHigh size={16} /></button>
                    {!s.translation && <button className="zl-btn zl-btn--ghost zl-btn--sm zl-line__trbtn" onClick={() => setShowTr(p => { const n = new Set(p); n.has(li) ? n.delete(li) : n.add(li); return n; })}>ID</button>}
                    <button className="zl-btn zl-btn--ghost zl-btn--icon zl-btn--sm" aria-label="Laporkan kalimat aneh" title="Kalimat ini aneh?" onClick={() => flagLine(text, li)}><Flag size={14} /></button>
                  </span>
                </p>
                {(s.translation || showTr.has(li)) && <p className="zl-line__tr">{l.id}</p>}
                </>}
              </div>
            </div>
          ))}
        </div>}
        {text.note && <p className="body-s zl-faint" style={{ marginTop: 16 }}>{text.note}</p>}
        <Questions text={text} />
        <div className="zl-reader__end">
          <button className="zl-btn zl-btn--secondary" onClick={async () => {
            const ws = wordsInText.map(w => c.wordById.get(w)!).filter(w => w && !prog.words.has(w.id) && w.lesson !== 'W');
            for (const w of ws) await introduceWord(w, { writing: writingChars(w) });
            go(`/session?words=${encodeURIComponent(wordsInText.join(','))}`);
          }}><Barbell size={16} />Latih kata dari bacaan ini</button>
          <NextText current={text} />
        </div>
      </article>
      {selWord && (wide
        ? <div className="zl-viewer__info"><WordPanel tok={selTok} word={selWord} gloss={gloss} onClose={() => setSel(null)} /></div>
        : <div className="zl-sheet-wrap" onClick={(e) => { if (e.target === e.currentTarget) setSel(null); }}><WordPanel sheet tok={selTok} word={selWord} gloss={gloss} onClose={() => setSel(null)} /></div>)}
      {wide && !selWord && !selTok?.nw && <div className="zl-viewer__info"><div className="zl-wordpanel zl-wordpanel--empty"><p className="title-s">Panel kata</p><p className="body-s zl-muted">Ketuk kata mana pun di teks untuk melihat pinyin sesuai konteks, arti di kalimat ini, kata satuan, keluarga hanzi, dan sumbernya.</p>{selTok?.n && <p className="body-s">Ini nama tokoh.</p>}</div></div>}
      {selTok?.n && !selWord && <NameToast tok={selTok} />}
      {selTok?.nw && (
        <div className={wide ? 'zl-viewer__info' : 'zl-sheet-wrap'} onClick={(e) => { if (!wide && e.target === e.currentTarget) setSel(null); }}>
          <aside className={`zl-wordpanel ${wide ? '' : 'is-sheet'}`} aria-label="Kata baru">
            <span className="zl-badge zl-badge--expanded" style={{ alignSelf: 'flex-start' }}>Kata baru · Expanded</span>
            <Hz t={selTok.t} s={selTok.ts} className="zl-wordpanel__zh zl-m-new" />
            <span className="zl-row-flex zl-gap-2"><Py py={selTok.py ?? []} tones={selTok.tn} className="title-m" /><AudioBtn text={selTok.t} /></span>
            <p className="title-s">{text.baru[selTok.t]}</p>
            <p className="body-s zl-muted">Kata ini belum ada di daftar Bab 0–8. Muncul beberapa kali di teks ini supaya bisa ditebak dari konteks.</p>
            <button className="zl-btn zl-btn--ghost zl-btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => setSel(null)}>Tutup</button>
          </aside>
        </div>
      )}
    </div>
  );
}

function NameToast({ tok }: { tok: Tok }) {
  useEffect(() => { const n = content().names.find(x => x.zh === tok.t); toast(<span><span className="zl-zh">{tok.t}</span> {n?.py} — {n?.arti ?? 'nama'}</span>); }, [tok]);
  return null;
}

async function flagLine(text: Text, line: number) {
  const note = window.prompt('Apa yang terasa aneh dari kalimat ini? (opsional)') ?? undefined;
  if (note === undefined) return;
  await db.flags.add({ textId: text.id, line, zh: text.lines[line].zh, note: note || undefined, at: Date.now() });
  toast('Terima kasih. Kalimat ini dicatat untuk direvisi (lihat Saya → Kalimat ditandai).');
}

function NextText({ current }: { current: Text }) {
  const c = content();
  const same = c.texts.filter(t => t.lesson === current.lesson);
  const idx = same.findIndex(t => t.id === current.id);
  const next = same[idx + 1] ?? c.texts.find(t => t.lesson === current.lesson + 1);
  if (!next) return null;
  return <a className="zl-btn zl-btn--primary" href={`#/read/${next.id}`}>Berikutnya: <Hz t={next.title} s={next.titleS} /></a>;
}

// ---------------- comprehension questions ----------------
function Questions({ text }: { text: Text }) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  if (!text.questions.length) return null;
  const results = text.questions.map((q, i) => checkQuestion(q, answers[i] ?? ''));
  const score = results.filter(r => r === true).length;
  return (
    <section className="zl-questions" aria-label="Pertanyaan pemahaman">
      <div className="zl-section-title"><h2>Pertanyaan pemahaman</h2><span className="zl-faint body-s">{text.questions.length} soal</span></div>
      <ol className="zl-stack zl-gap-4">
        {text.questions.map((q, i) => (
          <li key={i} className={`zl-q ${checked ? (results[i] === true ? 'is-ok' : results[i] === false ? 'is-bad' : '') : ''}`}>
            <p className="zl-q__prompt">{q.zh ? <Hz t={q.q} /> : q.q}</p>
            <QuestionInput q={q} value={answers[i] ?? ''} onChange={v => setAnswers(a => ({ ...a, [i]: v }))} disabled={checked} />
            {checked && <p className="body-s zl-q__answer">{results[i] === null ? 'Bandingkan dengan contoh jawaban: ' : 'Jawaban: '}<b>{formatAnswer(q)}</b></p>}
          </li>
        ))}
      </ol>
      {!checked
        ? <button className="zl-btn zl-btn--primary" onClick={async () => { setChecked(true); const auto = results.filter(r => r !== null).length; await db.texts.update(text.id, { completedAt: Date.now(), score: auto ? score / auto : 1 }); }}>Periksa jawaban</button>
        : <p className="title-s">Skor: {score} / {results.filter(r => r !== null).length} soal yang dinilai otomatis. Bacaan ditandai selesai.</p>}
    </section>
  );
}

function QuestionInput({ q, value, onChange, disabled }: { q: Question; value: string; onChange: (v: string) => void; disabled: boolean }) {
  if (q.type === 'tf') return (
    <div className="zl-row-flex zl-gap-2">
      {['Benar', 'Salah'].map(o => <button key={o} disabled={disabled} className={`zl-chip ${value === o ? 'is-active' : ''}`} onClick={() => onChange(o)}>{o}</button>)}
    </div>
  );
  if (q.type === 'mc') return (
    <div className="zl-row-flex zl-gap-2 zl-wrap">
      {q.options!.map(o => <button key={o} disabled={disabled} className={`zl-chip ${value === o ? 'is-active' : ''}`} onClick={() => onChange(o)}><Hz t={o} /></button>)}
    </div>
  );
  if (q.type === 'order') return <OrderInput items={q.a as string[]} value={value} onChange={onChange} disabled={disabled} />;
  return <input className="zl-input" value={value} disabled={disabled} onChange={e => onChange(e.target.value)} placeholder="Jawab dengan hanzi, pinyin, atau bahasa Indonesia" />;
}

/** Tap items in order; value is the chosen order joined with "|". */
export function OrderInput({ items, value, onChange, disabled }: { items: string[]; value: string; onChange: (v: string) => void; disabled: boolean }) {
  // deterministic scramble that never shows the answer order
  const shuffled = useMemo(() => (items.length > 1 ? [...items.slice(1), items[0]] : items), [items]);
  const picked = value ? value.split('|') : [];
  return (
    <div className="zl-stack zl-gap-2">
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        {shuffled.map(o => <button key={o} disabled={disabled || picked.includes(o)} className="zl-chip" onClick={() => onChange([...picked, o].join('|'))}><Hz t={o} /></button>)}
      </div>
      <div className="zl-row-flex zl-gap-2 zl-wrap body-s">
        {picked.length ? picked.map((p, i) => <span key={p} className="zl-badge zl-badge--book">{i + 1}. <Hz t={p} /></span>) : <span className="zl-faint">Ketuk sesuai urutan</span>}
        {picked.length > 0 && !disabled && <button className="zl-link" onClick={() => onChange('')}>Ulangi</button>}
      </div>
    </div>
  );
}

function formatAnswer(q: Question) {
  if (q.type === 'order') return (q.a as string[]).join(' → ');
  if (q.type === 'tf') return q.a === true || q.a === 'true' || q.a === 'Benar' ? 'Benar' : 'Salah';
  return Array.isArray(q.a) ? q.a.join(' / ') : String(q.a);
}

/** true/false for auto-graded questions; null when only self-check is possible. */
export function checkQuestion(q: Question, v: string): boolean | null {
  if (q.type === 'tf') return !!v && (v === 'Benar') === (q.a === true || q.a === 'true' || q.a === 'Benar');
  if (q.type === 'mc') return v === q.a;
  if (q.type === 'order') return v === (q.a as string[]).join('|');
  const refs = [...(Array.isArray(q.a) ? q.a : [String(q.a)]), ...(q.accept ?? [])];
  if (!v.trim()) return false;
  if (/[\u3400-\u9fff]/.test(v)) {
    const nv = normHanzi(v, content().s2t);
    return refs.some(r => {
      if (!/[\u3400-\u9fff]/.test(r)) return false;
      const nr = normHanzi(r, content().s2t);
      // full sentence or the key phrase of it (at least half of the reference)
      return gradeHanzi(v, [r], content().s2t).correct || (nv.length >= 1 && (nr.includes(nv) || nv.includes(nr)) && Math.min(nv.length, nr.length) / Math.max(nv.length, nr.length) >= 0.5);
    });
  }
  if (refs.some(r => r.toLowerCase().trim() === v.toLowerCase().trim())) return true;
  const idRefs = refs.filter(r => !/[\u3400-\u9fff]/.test(r));
  if (idRefs.length) return idRefs.some(r => gradeTranslation(v, r).correct);
  return null;
}

/** Mode dengar, satu cerita penuh: one player for the whole story (text hidden), like an audiobook. */
function StoryPlayer({ text, playing, pos, heard, rate, onPlay, onPause, onSeek, onRestart, onShowText, onReadAlong }: {
  text: Text; playing: number | null; pos: number; heard: boolean; rate: number;
  onPlay: () => void; onPause: () => void; onSeek: (i: number) => void; onRestart: () => void; onShowText: () => void; onReadAlong: () => void;
}) {
  const n = text.lines.length;
  const cur = playing ?? pos;
  const lens = text.lines.map(l => [...l.zh].length);
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const before = lens.slice(0, cur).reduce((a, b) => a + b, 0);
  // about 3 hanzi a second at 1×, plus the pause between lines
  const secs = (chars: number, lines: number) => chars / (3 * rate) + lines * 0.45;
  const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
  const isOn = playing !== null;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'BUTTON') return;
      if (e.key === ' ') { e.preventDefault(); isOn ? onPause() : onPlay(); }
      if (e.key === 'ArrowLeft') onSeek(cur - 1);
      if (e.key === 'ArrowRight') onSeek(cur + 1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
  return (
    <section className="zl-player" aria-label="Pemutar cerita">
      <div className="zl-player__head">
        <Headphones size={18} />
        <span className="title-s">Dengarkan satu cerita penuh</span>
        <span className="body-s zl-muted zl-num">{n} kalimat · ±{fmt(secs(total, n))}</span>
      </div>
      <p className="body-s zl-muted">Teks disembunyikan. Dengarkan sampai selesai, coba pahami ceritanya, lalu jawab soal di bawah. Buka teks kalau mau mengecek.</p>
      <div className="zl-player__controls">
        <button className="zl-btn zl-btn--ghost zl-btn--icon zl-btn--lg" onClick={() => onSeek(cur - 1)} disabled={cur === 0} aria-label="Mundur satu kalimat" title="Mundur satu kalimat (←)"><SkipBack size={22} /></button>
        <button className="zl-player__play" onClick={isOn ? onPause : onPlay} aria-label={isOn ? 'Jeda' : 'Putar'} title="Putar / jeda (Spasi)">{isOn ? <Pause size={30} weight="fill" /> : <Play size={30} weight="fill" />}</button>
        <button className="zl-btn zl-btn--ghost zl-btn--icon zl-btn--lg" onClick={() => onSeek(cur + 1)} disabled={cur >= n - 1} aria-label="Maju satu kalimat" title="Maju satu kalimat (→)"><SkipForward size={22} /></button>
      </div>
      <div className="zl-player__bar" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={cur}>
        <span style={{ width: `${((heard && !isOn ? total : before) / total) * 100}%` }} />
      </div>
      <div className="zl-row-flex zl-gap-2" style={{ justifyContent: 'space-between' }}>
        <span className="body-s zl-muted zl-num">{heard && !isOn ? 'Selesai' : `Kalimat ${cur + 1} dari ${n}`}</span>
        <span className="body-s zl-muted zl-num">{fmt(secs(heard && !isOn ? total : before, heard && !isOn ? n : cur))} / {fmt(secs(total, n))}</span>
      </div>
      {heard && !isOn && <p className="zl-player__done body-s"><CheckCircle size={16} weight="fill" /> Ceritanya sudah didengar sampai habis. Coba jawab soal di bawah dulu, baru buka teksnya.</p>}
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={onRestart}><ArrowCounterClockwise size={14} />Dari awal</button>
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={onReadAlong}><BookOpenText size={14} />Dengar sambil baca</button>
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={onShowText}><Eye size={14} />Tampilkan teks</button>
      </div>
    </section>
  );
}
