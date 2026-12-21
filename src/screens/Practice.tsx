import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Cards, Books, BookOpenText, Brain, ChalkboardTeacher, Exam, Headphones, Lightning, PencilLine, Shuffle, Sparkle, Target, Pause, Play, SkipBack, SkipForward, ArrowRight } from '@phosphor-icons/react';
import { content, loadText } from '../lib/content';
import { useSettings, setSettings } from '../lib/settings';
import { dueRows, review, Rating, useProgress, traceKey, logError, introduceWord, progress } from '../lib/srs';
import { speakQueue, stopSpeech, speak } from '../lib/speech';
import { go } from '../lib/router';
import { db } from '../lib/db';
import { shuffle, wordExercise, strokeExercise, reorderEx, dialogEx, listeningEx, readingEx, classifierEx, dictationEx, shadowEx, fillEx, grammarExercise, translateZhEx, translateIdEx, EX_LABEL, type Exercise, type ExKind } from '../lib/exercises';
import { writingChars } from '../lib/session';
import { hafalExercise } from '../lib/hafal';
import type { Sentence, Word } from '../lib/types';
import { ExerciseView, type ExResult } from '../components/ExerciseView';
import { Empty, Hz, Py, Seg, wordPy, pct } from '../components/ui';

const MODES: { id: string; title: string; when: string; what: string; icon: ReactNode; href: string }[] = [
  { id: 'today', title: 'Sesi Hari Ini', when: 'Setiap hari, tanpa berpikir', what: 'Campuran otomatis: ulangan, titik lemah, kata baru, bacaan pendek.', icon: <Sparkle size={20} />, href: '#/session' },
  { id: 'hafal', title: 'Hafal Hanzi', when: 'Menjelang kuis kosakata', what: 'Per bab, 10 kata sekali: kuis sampai hafal, ulang acak, tambah lagi. Plus kartu, cocokkan, sprint.', icon: <Cards size={20} />, href: '#/hafal' },
  { id: 'lesson', title: 'Belajar per Bab', when: 'Saat dosen membuka bab baru', what: 'Kenali → Pahami → Baca → Gunakan → Cek.', icon: <ChalkboardTeacher size={20} />, href: '#/lesson/1' },
  { id: 'quick', title: 'Ulang Cepat', when: '3–5 menit, misalnya di MRT', what: 'Kartu jatuh tempo, satu tangan: geser kanan ingat, kiri lupa.', icon: <Lightning size={20} />, href: '#/practice/quick' },
  { id: 'weak', title: 'Fokus Kelemahan', when: 'Setelah minggu yang berat', what: 'Kata dan pola dengan kesalahan terbanyak, per jenis kesalahan.', icon: <Target size={20} />, href: '#/session?mode=weak&len=10' },
  { id: 'read', title: 'Imersi Bacaan', when: 'Saat santai', what: 'Bacaan bersambung dengan skor keterbacaan; latihan setelah selesai.', icon: <BookOpenText size={20} />, href: '#/read' },
  { id: 'listen', title: 'Dengar Saja', when: 'Jalan kaki, layar mati', what: 'Kalimat diputar: hanzi → jeda → arti Indonesia.', icon: <Headphones size={20} />, href: '#/practice/listen' },
  { id: 'grammar', title: 'Latihan Grammar', when: 'Pola terasa goyah', what: 'Kartu pola + drill bertingkat, termasuk perbandingan pola.', icon: <Brain size={20} />, href: '#/dict/grammar' },
  { id: 'vocab', title: 'Penguasaan Kosakata', when: 'Mengejar kata pensil', what: 'Semua jejak lemah, termasuk tulis goresan.', icon: <Books size={20} />, href: '#/session?mode=vocab&len=10' },
  { id: 'write', title: 'Tulis Goresan', when: 'Latihan buku hanzi', what: 'Tulis 276 hanzi buku 漢字習寫本 goresan demi goresan.', icon: <PencilLine size={20} />, href: '#/practice/write' },
  { id: 'mix', title: 'Campuran', when: 'Ulangan lintas bab', what: 'Soal acak dari bab pilihanmu.', icon: <Shuffle size={20} />, href: '#/practice/mix' },
  { id: 'exam', title: 'Persiapan Ujian', when: '1–2 minggu sebelum kuis', what: 'Simulasi format workbook/TOCFL berwaktu dan laporan per bagian.', icon: <Exam size={20} />, href: '#/practice/exam' },
];

export function Practice({ mode, sub, query }: { mode?: string; sub?: string; query: URLSearchParams }) {
  if (mode === 'try') return <TryKind kind={sub as ExKind | undefined} />;
  if (mode === 'quick') return <QuickReview />;
  if (mode === 'listen') return <ListenOnly />;
  if (mode === 'write') return <WritePractice lesson={query.get('l')} />;
  if (mode === 'mix') return <MixPicker />;
  if (mode === 'exam') return <ExamMode />;
  return (
    <div className="zl-page">
      <header className="zl-pagehead">
        <p className="zl-eyebrow">Latihan · {MODES.length} mode</p>
        <h1 className="display-l">練一練</h1>
        <p className="body-l zl-muted">Tidak perlu memilih setiap hari — tombol “Mulai sesi” di Hari ini sudah menyusun campuran terbaik. Mode di bawah untuk saat kamu punya tujuan khusus.</p>
      </header>
      <div className="zl-modegrid">
        {MODES.map(m => (
          <a key={m.id} href={m.href} className="zl-modecard">
            <span className="zl-modecard__icon">{m.icon}</span>
            <span className="title-m">{m.title}</span>
            <span className="body-s zl-accent">{m.when}</span>
            <span className="body-s zl-muted">{m.what}</span>
          </a>
        ))}
      </div>
      <section>
        <div className="zl-section-title"><h2>Katalog tipe latihan</h2><span className="zl-faint body-s">{new Set(Object.values(EX_LABEL)).size} tipe · coba satu per satu</span></div>
        <div className="zl-row-flex zl-gap-2 zl-wrap">
          {(Object.keys(EX_LABEL) as ExKind[]).filter((k, i, a) => a.findIndex(x => EX_LABEL[x] === EX_LABEL[k]) === i).map(k => <a key={k} className="zl-chip" href={`#/practice/try/${k}`}>{EX_LABEL[k]}</a>)}
        </div>
      </section>
    </div>
  );
}

/** Try one exercise type with a random item from the lessons already met (or Bab 1–3). */
function TryKind({ kind }: { kind?: ExKind }) {
  const c = content();
  const [n, setN] = useState(0);
  const [ex, setEx] = useState<Exercise | null>(null);
  useEffect(() => {
    if (!kind) return;
    const known = [...progress().words.keys()].map(id => c.wordById.get(id)!).filter(w => w && w.lesson !== 'W');
    const pool = known.length > 8 ? known : c.words.filter(w => w.lesson !== 'W' && (w.lesson as number) >= 1 && (w.lesson as number) <= 3);
    const maxL = Math.max(3, ...pool.map(w => w.lesson as number));
    (async () => {
      let e: Exercise | null = null;
      for (let guard = 0; guard < 40 && !e; guard++) e = await makeKind(kind, pool, maxL);
      setEx(e);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, n]);
  if (!kind || !EX_LABEL[kind]) return <div className="zl-page"><Back /><Empty icon={<Sparkle size={20} />} title="Tipe latihan tidak dikenal." /></div>;
  return (
    <div className="zl-session">
      <div className="zl-session__bar"><a href="#/practice" className="zl-btn zl-btn--ghost zl-btn--sm"><ArrowLeft size={14} />Latihan</a><span className="body-s zl-muted">Coba: {EX_LABEL[kind]}</span><span /></div>
      {ex ? <ExerciseView key={ex.key + n} item={ex} overridesLeft={1} onNext={async (r) => { if (r && ex.trace !== 'X' && progress().traces.has(traceKey(ex.itemId, ex.trace))) await review(ex.itemId, ex.trace, r.rating, { ex: ex.kind, correct: r.correct, toneOk: r.toneOk }); setN(n + 1); }} />
        : <p className="zl-muted">Menyiapkan soal…</p>}
    </div>
  );
}

async function makeKind(kind: ExKind, pool: Word[], maxL: number): Promise<Exercise | null> {
  const c = content();
  const w = pool[Math.floor(Math.random() * pool.length)];
  const ss = c.sentences.filter(s => s.lesson <= maxL && s.tokens.filter(t => !t.p).length >= 3 && s.tokens.filter(t => !t.p).length <= 10);
  const s = ss[Math.floor(Math.random() * ss.length)];
  const byTrace = (t: 'R' | 'P' | 'A' | 'T', step: number, want: ExKind) => { const e = wordExercise(w, t, step); return e.kind === want ? e : null; };
  switch (kind) {
    case 'meaning-choice': return byTrace('R', 0, kind);
    case 'meaning-type': return { ...wordExercise(w, 'R', 0), kind, options: undefined };
    case 'word-choice': case 'pinyin-choice': case 'sound-choice': return hafalExercise(w, kind);
    case 'hanzi-tiles': return byTrace('P', 0, kind);
    case 'hanzi-type': return { ...wordExercise(w, 'P', 3), kind, answer: w.f, options: undefined };
    case 'homophone': return byTrace('P', 0, kind);
    case 'pinyin-type': return { ...wordExercise(w, 'T', 2), kind, answer: w.py[0] };
    case 'classifier': return w.m ? classifierEx(w) : null;
    case 'stroke': { const ch = [...w.f[0]].find(x => c.chars[x]?.stroke); return ch ? strokeExercise(ch) : null; }
    case 'tone-tap': return w.tones[0].length <= 3 ? { ...wordExercise(w, 'T', 2), kind, answer: w.tones[0].map(String) } : null;
    case 'minimal-pair': return byTrace('T', 2, kind);
    case 'listen-choice': return byTrace('A', 0, kind);
    case 'dictation': return s ? { ...dictationEx(s, s.id), trace: 'X' } : null;
    case 'shadowing': return s ? { ...shadowEx(s, s.id), trace: 'X' } : null;
    case 'reorder': return s ? { ...reorderEx(s, s.id), trace: 'X' } : null;
    case 'fill': return s ? fillEx(s) : null;
    case 'correct': case 'transform': case 'pattern-choice': {
      const gs = c.grammar.filter(g => g.lesson <= maxL);
      const e = grammarExercise(gs[Math.floor(Math.random() * gs.length)]);
      return e.kind === kind ? { ...e, trace: 'X' } : null;
    }
    case 'translate-zh': return s ? { ...translateZhEx(s, s.id), trace: 'X' } : null;
    case 'translate-id': return s ? { ...translateIdEx(s, s.id), trace: 'X' } : null;
    case 'reading': case 'listening': case 'dialog': {
      const ts = c.texts.filter(t => t.lesson <= maxL && (kind !== 'dialog' || t.genre === 'dialog'));
      const t = await loadText(ts[Math.floor(Math.random() * ts.length)].id);
      if (kind === 'dialog') return dialogEx(t);
      return kind === 'reading' ? readingEx(t) : t.questions.length ? listeningEx(t) : null;
    }
  }
}

function Back({ to = '#/practice', label = 'Latihan' }: { to?: string; label?: string }) {
  return <a href={to} className="zl-btn zl-btn--ghost zl-btn--sm" style={{ marginBottom: 12 }}><ArrowLeft size={14} />{label}</a>;
}

// ---------------- Ulang Cepat (swipe flashcards) ----------------
function QuickReview() {
  const c = content();
  const prog = useProgress();
  const queue = useMemo(() => {
    const rows = dueRows().filter(r => r.trace === 'R' || r.trace === 'P' || r.trace === 'T');
    const seen = new Set<string>();
    return rows.filter(r => { if (seen.has(r.itemId)) return false; seen.add(r.itemId); return c.wordById.has(r.itemId); }).slice(0, 40).map(r => ({ w: c.wordById.get(r.itemId)!, trace: r.trace as 'R' | 'P' | 'T' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);
  const [score, setScore] = useState({ ok: 0, no: 0 });
  void prog;
  if (!queue.length) return <div className="zl-page zl-page--narrow"><Back /><Empty icon={<Lightning size={20} />} title="Tidak ada kartu jatuh tempo.">Kamu sudah mengulang semuanya. Coba Sesi Hari Ini untuk kata baru.</Empty></div>;
  if (i >= queue.length) return (
    <div className="zl-page zl-page--narrow zl-summary"><Back /><h1 className="display-l">完成！</h1><p className="body-l">{score.ok} ingat · {score.no} lupa dari {queue.length} kartu.</p><a className="zl-btn zl-btn--primary zl-btn--lg" href="#/">Kembali ke Hari ini</a></div>
  );
  const { w, trace } = queue[i];
  const answer = async (ok: boolean) => {
    await review(w.id, trace, ok ? Rating.Good : Rating.Again, { ex: 'quick', correct: ok });
    setScore(s => ok ? { ...s, ok: s.ok + 1 } : { ...s, no: s.no + 1 });
    setFlipped(false); setDx(0); setI(i + 1);
  };
  const front = trace === 'R' ? <Hz t={w.f[0]} s={w.fs[0]} className="zl-flash__zh" /> : trace === 'T' ? <><Hz t={w.f[0]} s={w.fs[0]} className="zl-flash__zh" /><span className="body-s zl-faint">Ingat pinyin dan nadanya</span></> : <span className="display-m">{w.arti}</span>;
  return (
    <div className="zl-page zl-page--narrow">
      <div className="zl-row-flex zl-gap-2" style={{ justifyContent: 'space-between' }}><Back /><span className="body-s zl-muted zl-num">{i + 1} / {queue.length}</span></div>
      <div className="zl-progress" style={{ marginBottom: 16 }}><span style={{ width: `${(i / queue.length) * 100}%` }} /></div>
      <div
        className={`zl-flash ${flipped ? 'is-flipped' : ''}`}
        style={{ translate: `${dx}px 0`, rotate: `${dx / 30}deg` }}
        onPointerDown={(e) => { start.current = e.clientX; }}
        onPointerMove={(e) => { if (start.current !== null && flipped) setDx(e.clientX - start.current); }}
        onPointerUp={() => { const d = dx; start.current = null; if (flipped && Math.abs(d) > 90) answer(d > 0); else { setDx(0); if (Math.abs(d) < 8) { setFlipped(true); if (!flipped) speak(w.f[0]); } } }}
        role="button" tabIndex={0} aria-label={flipped ? 'Kartu terbuka' : 'Ketuk untuk membalik'}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { setFlipped(true); speak(w.f[0]); } if (flipped && e.key === 'ArrowRight') answer(true); if (flipped && e.key === 'ArrowLeft') answer(false); }}
      >
        {!flipped ? <div className="zl-flash__face">{front}<span className="body-s zl-faint">Ketuk untuk membalik</span></div> : (
          <div className="zl-flash__face">
            <Hz t={w.f[0]} s={w.fs[0]} className="zl-flash__zh" />
            <Py {...wordPy(w)} className="title-l" />
            <span className="title-m">{w.arti}</span>
          </div>
        )}
      </div>
      <div className="zl-row-flex zl-gap-3" style={{ justifyContent: 'center', marginTop: 20 }}>
        <button className="zl-btn zl-btn--secondary zl-btn--xl" disabled={!flipped} onClick={() => answer(false)}>Lupa</button>
        <button className="zl-btn zl-btn--primary zl-btn--xl" disabled={!flipped} onClick={() => answer(true)}>Ingat</button>
      </div>
      <p className="body-s zl-faint" style={{ textAlign: 'center', marginTop: 12 }}>Geser kartu: kanan = ingat, kiri = lupa. Keyboard: ← →</p>
    </div>
  );
}

// ---------------- Dengar Saja ----------------
function ListenOnly() {
  const c = content();
  const set = useSettings();
  const [lessons, setLessons] = useState<number[]>(() => [Math.max(1, set.currentLesson)]);
  const [order, setOrder] = useState<'urut' | 'acak'>('urut');
  const [withId, setWithId] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [idx, setIdx] = useState(0);
  const stop = useRef<() => void>(() => {});
  const list = useMemo(() => {
    const ss = c.sentences.filter(s => lessons.includes(s.lesson));
    return order === 'acak' ? shuffle(ss) : ss;
  }, [lessons, order, c.sentences]);
  const cur: Sentence | undefined = list[idx];

  const playFrom = (start: number) => {
    stop.current();
    if (!list.length) return;
    const items = list.slice(start).flatMap(s => [{ text: s.zh, pause: 1400 }, ...(withId ? [{ text: s.tr, lang: 'id-ID', pause: 900 }] : []), { text: s.zh, pause: 1600 }]);
    const per = withId ? 3 : 2;
    setPlaying(true);
    stop.current = speakQueue(items, (i) => setIdx(start + Math.floor(i / per)), () => setPlaying(false));
  };
  useEffect(() => () => stop.current(), []);
  useEffect(() => {
    // lock-screen / headset controls
    const ms = navigator.mediaSession;
    if (!ms || !cur) return;
    try {
      ms.metadata = new MediaMetadata({ title: cur.zh, artist: cur.tr, album: '字路 · Dengar Saja' });
      ms.setActionHandler('play', () => playFrom(idx));
      ms.setActionHandler('pause', () => { stop.current(); setPlaying(false); });
      ms.setActionHandler('nexttrack', () => playFrom(Math.min(list.length - 1, idx + 1)));
      ms.setActionHandler('previoustrack', () => playFrom(Math.max(0, idx - 1)));
    } catch { /* unsupported */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, idx]);

  return (
    <div className="zl-page zl-page--narrow">
      <Back />
      <h1 className="display-l">聽一聽</h1>
      <p className="body-l zl-muted">Setiap kalimat diputar dalam Mandarin, jeda, arti Indonesia, lalu Mandarin sekali lagi. Bisa dikendalikan dari layar kunci atau headset bila browser mendukung.</p>
      <div className="zl-stack zl-gap-3" style={{ margin: '20px 0' }}>
        <div className="zl-filterbar">{c.book.lessons.map(l => <button key={l.n} className={`zl-chip ${lessons.includes(l.n) ? 'is-active' : ''}`} onClick={() => setLessons(ls => ls.includes(l.n) ? ls.filter(x => x !== l.n) : [...ls, l.n])}>Bab {l.n}</button>)}</div>
        <div className="zl-row-flex zl-gap-3 zl-wrap">
          <Seg label="Urutan" value={order} onChange={setOrder} options={[{ value: 'urut', label: 'Urut' }, { value: 'acak', label: 'Acak' }]} />
          <Seg label="Arti" value={withId ? 'ya' : 'tidak'} onChange={v => setWithId(v === 'ya')} options={[{ value: 'ya', label: 'Dengan arti' }, { value: 'tidak', label: 'Mandarin saja' }]} />
          <Seg label="Kecepatan" value={set.speechRate} onChange={v => setSettings({ speechRate: v })} options={[{ value: 0.6, label: '0,6×' }, { value: 0.8, label: '0,8×' }, { value: 1, label: '1×' }]} />
        </div>
        <p className="body-s zl-faint zl-num">{list.length} kalimat</p>
      </div>
      {cur ? (
        <div className="zl-panel zl-panel--pad zl-listen">
          <Hz t={cur.zh} s={cur.zhs} className="zl-listen__zh" />
          <p className="zl-py body-l zl-muted">{cur.tokens.filter(t => !t.p).map(t => t.py?.join('')).join(' ')}</p>
          <p className="body-l">{cur.tr}</p>
          <div className="zl-row-flex zl-gap-2" style={{ justifyContent: 'center' }}>
            <button className="zl-btn zl-btn--secondary zl-btn--icon zl-btn--lg" aria-label="Sebelumnya" onClick={() => playFrom(Math.max(0, idx - 1))}><SkipBack size={20} /></button>
            {playing ? <button className="zl-btn zl-btn--primary zl-btn--xl" onClick={() => { stop.current(); stopSpeech(); setPlaying(false); }}><Pause size={20} />Jeda</button>
              : <button className="zl-btn zl-btn--primary zl-btn--xl" onClick={() => playFrom(idx)}><Play size={20} />Putar</button>}
            <button className="zl-btn zl-btn--secondary zl-btn--icon zl-btn--lg" aria-label="Berikutnya" onClick={() => playFrom(Math.min(list.length - 1, idx + 1))}><SkipForward size={20} /></button>
          </div>
          <p className="body-s zl-faint zl-num" style={{ textAlign: 'center' }}>{idx + 1} / {list.length}</p>
        </div>
      ) : <Empty icon={<Headphones size={20} />} title="Pilih minimal satu bab." />}
    </div>
  );
}

// ---------------- Tulis goresan ----------------
function WritePractice({ lesson }: { lesson: string | null }) {
  const c = content();
  const prog = useProgress();
  const [i, setI] = useState(0);
  const lessonsWithWriting = c.book.lessons.filter(l => Object.values(c.chars).some(ch => ch.w === l.n));
  const L = lesson !== null ? Number(lesson) : null;
  const chars = useMemo(() => L === null ? [] : Object.entries(c.chars).filter(([, v]) => v.w === L).map(([k]) => k), [L, c.chars]);
  if (L === null) return (
    <div className="zl-page"><Back />
      <h1 className="display-l">寫一寫</h1>
      <p className="body-l zl-muted">Hanzi dari buku latihan menulis (漢字習寫本), per bab. Tulis goresan demi goresan di kotak 田字格; urutan dan arah goresan diperiksa.</p>
      <div className="zl-modegrid" style={{ marginTop: 20 }}>
        {lessonsWithWriting.map(l => {
          const cs = Object.entries(c.chars).filter(([, v]) => v.w === l.n).map(([k]) => k);
          const done = cs.filter(ch => (prog.traces.get(traceKey(`c:${ch}`, 'W'))?.card.reps ?? 0) > 0).length;
          return <a key={l.n} href={`#/practice/write?l=${l.n}`} className="zl-modecard"><span className="title-m">Bab {l.n}</span><Hz t={cs.join('')} className="zl-writeset" /><span className="body-s zl-muted zl-num">{done}/{cs.length} sudah dilatih</span></a>;
        })}
      </div>
    </div>
  );
  if (i >= chars.length) return <div className="zl-page zl-page--narrow zl-summary"><Back to="#/practice/write" label="Tulis goresan" /><h1 className="display-l">寫完了！</h1><p className="body-l">{chars.length} hanzi Bab {L} selesai.</p><a className="zl-btn zl-btn--primary zl-btn--lg" href="#/practice/write">Pilih bab lain</a></div>;
  const ex: Exercise = strokeExercise(chars[i]);
  return (
    <div className="zl-session">
      <div className="zl-session__bar"><a href="#/practice/write" className="zl-btn zl-btn--ghost zl-btn--sm"><ArrowLeft size={14} />Bab</a><span className="body-s zl-muted">Tulis · Bab {L}</span><span className="body-s zl-muted zl-num">{i + 1} / {chars.length}</span></div>
      <div className="zl-progress zl-session__progress"><span style={{ width: `${(i / chars.length) * 100}%` }} /></div>
      <ExerciseView key={ex.key + i} item={ex} overridesLeft={0} onNext={async (r) => {
        if (r) { await review(ex.itemId, 'W', r.rating, { ex: 'stroke', correct: r.correct }); if (r.errorKind) await logError(r.errorKind, ex.itemId, 'stroke'); }
        setI(i + 1);
      }} />
    </div>
  );
}

// ---------------- Campuran ----------------
function MixPicker() {
  const c = content();
  const [ls, setLs] = useState<number[]>([1, 2, 3]);
  const [len, setLen] = useState<5 | 10 | 15>(10);
  return (
    <div className="zl-page zl-page--narrow"><Back />
      <h1 className="display-l">混合練習</h1>
      <p className="body-l zl-muted">Soal acak (kata, bunyi, kalimat, pola) dari bab yang kamu pilih. Cocok untuk ulangan lintas bab.</p>
      <div className="zl-filterbar" style={{ margin: '20px 0' }}>{c.book.lessons.map(l => <button key={l.n} className={`zl-chip ${ls.includes(l.n) ? 'is-active' : ''}`} onClick={() => setLs(x => x.includes(l.n) ? x.filter(y => y !== l.n) : [...x, l.n].sort())}>Bab {l.n}</button>)}</div>
      <div className="zl-row-flex zl-gap-3 zl-wrap">
        <Seg label="Durasi" value={len} onChange={setLen} options={[{ value: 5, label: '5 mnt' }, { value: 10, label: '10 mnt' }, { value: 15, label: '15 mnt' }]} />
        <button className="zl-btn zl-btn--primary zl-btn--lg" disabled={!ls.length} onClick={() => go(`/session?mode=mix&len=${len}&lessons=${ls.join(',')}`)}>Mulai<ArrowRight size={16} /></button>
      </div>
    </div>
  );
}

// ---------------- Persiapan Ujian ----------------
type Section = { id: string; zh: string; id_: string; items: Exercise[] };

async function buildExam(lessons: number[]): Promise<Section[]> {
  const c = content();
  const ws = c.words.filter(w => w.lesson !== 'W' && lessons.includes(w.lesson as number));
  const pick = (n: number, f: (w: Word) => boolean = () => true) => shuffle(ws.filter(f)).slice(0, n);
  const texts = c.texts.filter(t => lessons.includes(t.lesson));
  const dialogs = await Promise.all(shuffle(texts.filter(t => t.genre === 'dialog')).slice(0, 3).map(t => loadText(t.id)));
  const reads = await Promise.all(shuffle(texts.filter(t => t.genre !== 'dialog' && t.level >= 2)).slice(0, 2).map(t => loadText(t.id)));
  const listens = await Promise.all(shuffle(texts).slice(0, 2).map(t => loadText(t.id)));
  const ss = c.sentences.filter(s => lessons.includes(s.lesson) && s.tokens.filter(t => !t.p).length >= 4 && s.tokens.filter(t => !t.p).length <= 9);
  const mk = (w: Word, kind: Exercise['kind']): Exercise => {
    const base = wordExercise(w, kind === 'pinyin-type' || kind === 'tone-tap' || kind === 'minimal-pair' ? 'T' : 'P', 3);
    if (kind === 'tone-tap') return { ...base, kind, answer: w.tones[0].map(String) };
    if (kind === 'pinyin-type') return { ...base, kind, answer: w.py[0] };
    if (kind === 'hanzi-type') return { ...base, kind, answer: w.f };
    return base;
  };
  const pronChoice = (w: Word): Exercise => {
    // 選出正確的發音: choose the right pinyin among tone variants
    const right = w.ps[0].join(' ');
    const variants = new Set([right]);
    let guard = 0;
    while (variants.size < 4 && guard++ < 30) variants.add(w.ps[0].map(p => { const t = Math.ceil(Math.random() * 4); return p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/([aeiouü])/, `$1${['\u0304', '\u0301', '\u030c', '\u0300'][t - 1]}`).normalize('NFC'); }).join(' '));
    return { key: `pc:${w.id}:${Math.random()}`, kind: 'minimal-pair', itemId: w.id, trace: 'T', word: w, pairs: [...variants].sort(() => Math.random() - 0.5).map(v => ({ py: v.split(' ').map(x => { const d = x.normalize('NFD'); const tone = d.includes('\u0304') ? 1 : d.includes('\u0301') ? 2 : d.includes('\u030c') ? 3 : d.includes('\u0300') ? 4 : 5; return d.replace(/[\u0300-\u036f]/g, '').replace('ü', 'v') + tone; }).join(' '), ids: v === right ? [w.id] : [] })), answer: '' };
  };
  const pcs = pick(4, w => w.cls !== 'frasa').map(pronChoice).map(e => ({ ...e, answer: e.pairs!.find(p => p.ids.length)!.py }));
  return [
    { id: 'tone', zh: '聲調辨識', id_: 'Mengenali nada', items: pick(5, w => w.tones[0].length <= 2 && w.cls !== 'frasa').map(w => mk(w, 'tone-tap')) },
    { id: 'pron', zh: '選出正確的發音', id_: 'Pilih pelafalan yang benar', items: pcs },
    { id: 'listen', zh: '聽短文回答問題', id_: 'Dengar teks, jawab (O/X)', items: listens.filter(t => t.questions.length).map(t => listeningEx(t)) },
    { id: 'pinyin', zh: '寫出漢語拼音和聲調', id_: 'Tulis pinyin dan nada', items: pick(5).map(w => mk(w, 'pinyin-type')) },
    { id: 'hanzi', zh: '寫出中國字', id_: 'Tulis hanzi', items: pick(5, w => [...w.f[0]].length <= 2).map(w => ({ ...mk(w, 'hanzi-type'), kind: 'hanzi-type' as const, options: undefined, prompt: 'pinyin' })) },
    { id: 'order', zh: '句子重組', id_: 'Susun ulang kalimat', items: shuffle(ss).slice(0, 4).map(s => reorderEx(s, s.id, 'G')).map(e => ({ ...e, trace: 'X' as const })) },
    { id: 'dialog', zh: '完成對話', id_: 'Lengkapi dialog', items: dialogs.map(t => dialogEx(t)).filter(Boolean) as Exercise[] },
    { id: 'read', zh: '閱讀測驗', id_: 'Tes membaca', items: reads.filter(t => t.questions.length).map(t => readingEx(t)) },
  ].filter(s => s.items.length);
}

function ExamMode() {
  const c = content();
  const set = useSettings();
  const [ls, setLs] = useState<number[]>(() => Array.from({ length: Math.max(1, set.currentLesson) }, (_, i) => i + 1));
  const [sections, setSections] = useState<Section[] | null>(null);
  const [pos, setPos] = useState({ s: 0, i: 0 });
  const [res, setRes] = useState<Record<string, { ok: number; n: number }>>({});
  const [startedAt, setStartedAt] = useState(0);
  const [done, setDone] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t); }, []);

  if (!sections) return (
    <div className="zl-page zl-page--narrow"><Back />
      <h1 className="display-l">考試準備</h1>
      <p className="body-l zl-muted">Simulasi berformat workbook dan TOCFL: 聲調辨識, 選出正確的發音, 聽短文回答問題, 寫出漢語拼音和聲調, 寫出中國字, 句子重組, 完成對話, 閱讀測驗. Waktunya dihitung; di akhir ada laporan per bagian.</p>
      <p className="title-s" style={{ marginTop: 20 }}>Bab yang diujikan</p>
      <div className="zl-filterbar" style={{ margin: '8px 0 20px' }}>{c.book.lessons.filter(l => l.n > 0).map(l => <button key={l.n} className={`zl-chip ${ls.includes(l.n) ? 'is-active' : ''}`} onClick={() => setLs(x => x.includes(l.n) ? x.filter(y => y !== l.n) : [...x, l.n].sort())}>Bab {l.n}</button>)}</div>
      <button className="zl-btn zl-btn--primary zl-btn--lg" disabled={!ls.length} onClick={async () => { setSections(await buildExam(ls)); setStartedAt(Date.now()); }}>Mulai simulasi<ArrowRight size={16} /></button>
    </div>
  );
  const total = sections.reduce((n, s) => n + s.items.length, 0);
  const answered = Object.values(res).reduce((n, r) => n + r.n, 0);
  const secs = Math.floor((Date.now() - startedAt) / 1000);
  if (done) {
    const all = Object.values(res).reduce((a, r) => ({ ok: a.ok + r.ok, n: a.n + r.n }), { ok: 0, n: 0 });
    return (
      <div className="zl-page zl-page--narrow">
        <Back />
        <p className="zl-eyebrow zl-num">{Math.floor(secs / 60)} menit {secs % 60} detik · Bab {ls.join(', ')}</p>
        <h1 className="display-l">成績 {pct(all.n ? all.ok / all.n : 0)}</h1>
        <div className="zl-panel zl-list" style={{ margin: '20px 0' }}>
          {sections.map(s => { const r = res[s.id] ?? { ok: 0, n: 0 }; const p = r.n ? r.ok / r.n : 0; return (
            <div key={s.id} className="zl-row">
              <span className="zl-stack zl-grow"><Hz t={s.zh} className="title-s" /><span className="body-s zl-muted">{s.id_}</span></span>
              <span className="zl-meter__bar" style={{ maxWidth: 140 }}><span style={{ width: pct(p) }} /></span>
              <span className={`zl-badge ${p >= 0.8 ? 'zl-badge--ok' : p >= 0.5 ? 'zl-badge--outline' : 'zl-badge--bad'} zl-num`}>{r.ok}/{r.n}</span>
            </div>
          ); })}
        </div>
        <p className="body zl-muted">Bagian di bawah 80% sebaiknya dilatih lagi. Kesalahanmu sudah dicatat di Fokus Kelemahan.</p>
        <div className="zl-row-flex zl-gap-2 zl-wrap" style={{ marginTop: 16 }}>
          <a className="zl-btn zl-btn--primary zl-btn--lg" href="#/session?mode=weak&len=10">Latih kelemahan</a>
          <button className="zl-btn zl-btn--secondary zl-btn--lg" onClick={() => { setSections(null); setRes({}); setPos({ s: 0, i: 0 }); setDone(false); }}>Simulasi baru</button>
        </div>
      </div>
    );
  }
  const sec = sections[pos.s];
  const ex = sec.items[pos.i];
  const onNext = async (r: ExResult | null) => {
    if (r) {
      if (ex.trace !== 'X' && progress().traces.has(traceKey(ex.itemId, ex.trace))) await review(ex.itemId, ex.trace, r.rating, { ex: `exam:${ex.kind}`, correct: r.correct, toneOk: r.toneOk });
      else if (ex.trace !== 'X' && ex.word && !r.correct) await introduceWord(ex.word, { writing: writingChars(ex.word) });
      if (r.errorKind) await logError(r.errorKind, ex.itemId, `exam:${ex.kind}`);
      setRes(x => ({ ...x, [sec.id]: { ok: (x[sec.id]?.ok ?? 0) + (r.correct ? 1 : 0), n: (x[sec.id]?.n ?? 0) + 1 } }));
    }
    if (pos.i + 1 < sec.items.length) setPos({ s: pos.s, i: pos.i + 1 });
    else if (pos.s + 1 < sections.length) setPos({ s: pos.s + 1, i: 0 });
    else { setDone(true); await db.sessions.add({ at: Date.now(), minutes: Math.round(secs / 60), mode: 'exam', answered: total, correct: 0, promoted: [] }).catch(() => {}); }
  };
  return (
    <div className="zl-session">
      <div className="zl-session__bar">
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => { if (confirm('Akhiri simulasi dan lihat laporan?')) setDone(true); }}>Akhiri</button>
        <span className="body-s zl-muted"><Hz t={sec.zh} /> · {sec.id_}</span>
        <span className="body-s zl-muted zl-num">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')} · {answered + 1}/{total}</span>
      </div>
      <div className="zl-progress zl-session__progress"><span style={{ width: `${(answered / total) * 100}%` }} /></div>
      <ExerciseView key={ex.key} item={ex} onNext={onNext} overridesLeft={0} />
    </div>
  );
}

