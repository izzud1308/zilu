import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Cards, Check, CheckCircle, Headphones } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { db } from '../lib/db';
import { go } from '../lib/router';
import { introduceWord, mastery, review, useProgress, ensureGrammar, logError, markKnown } from '../lib/srs';
import { setSettings, getSettings } from '../lib/settings';
import { grammarExercise, wordExercise, fillEx, reorderEx, translateZhEx, rand, shuffle, sentencesFor, type Exercise } from '../lib/exercises';
import { interleave, writingChars, type SessionItem } from '../lib/session';
import { speak } from '../lib/speech';
import type { Trace } from '../lib/types';
import { AudioBtn, Hz, Py, pct, wordPy, toast, useZh } from '../components/ui';
import { ExerciseView, type ExResult } from '../components/ExerciseView';
import { adaptList } from '../lib/hafal';
import { GENRE } from './Reader';

const STEPS = [
  { id: 'kenali', zh: '認識', title: 'Kenali', desc: 'Kata baru 5–7 sekaligus, dengan audio dan contoh.' },
  { id: 'pahami', zh: '理解', title: 'Pahami', desc: 'Satu pola per layar, langsung drill.' },
  { id: 'baca', zh: '閱讀', title: 'Baca', desc: '2–3 bacaan Strict dengan kata dan pola baru.' },
  { id: 'gunakan', zh: '運用', title: 'Gunakan', desc: 'Susun, isi, terjemahkan, koreksi.' },
  { id: 'cek', zh: '檢查', title: 'Cek', desc: 'Kuis campuran 10 soal. ≥80% = bab siap.' },
] as const;
type StepId = typeof STEPS[number]['id'];
type LessonState = { done: StepId[]; check?: number };

async function getState(n: number): Promise<LessonState> {
  try { return ((await db.kv.get(`lesson:${n}`))?.value as LessonState) ?? { done: [] }; } catch { return { done: [] }; }
}
async function markStep(n: number, step: StepId, extra: Partial<LessonState> = {}) {
  const s = await getState(n);
  const next = { ...s, ...extra, done: [...new Set([...s.done, step])] };
  await db.kv.put({ key: `lesson:${n}`, value: next });
  return next;
}

export function LessonPath({ n, step }: { n: number; step?: string }) {
  const c = content();
  const lesson = c.book.lessons.find(l => l.n === n);
  const [state, setState] = useState<LessonState>({ done: [] });
  useEffect(() => { getState(n).then(setState); if (n > getSettings().currentLesson) setSettings({ currentLesson: n }); }, [n]);
  const z = useZh();
  if (!lesson) return null;
  const complete = async (s: StepId, extra: Partial<LessonState> = {}) => { setState(await markStep(n, s, extra)); };
  const body = step === 'kenali' ? <Kenali n={n} onDone={() => complete('kenali')} />
    : step === 'pahami' ? <Pahami n={n} onDone={() => complete('pahami')} />
      : step === 'baca' ? <Baca n={n} onDone={() => complete('baca')} />
        : step === 'gunakan' ? <Gunakan n={n} onDone={() => complete('gunakan')} />
          : step === 'cek' ? <Cek n={n} onDone={(score) => complete('cek', { check: score })} />
            : null;
  return (
    <div className="zl-page zl-lesson">
      <aside className="zl-lesson__rail">
        <a href="#/" className="zl-btn zl-btn--ghost zl-btn--sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft size={14} />Hari ini</a>
        <div className="zl-row-flex zl-gap-1 zl-wrap">{c.book.lessons.map(l => <a key={l.n} href={`#/lesson/${l.n}`} className={`zl-chip ${l.n === n ? 'is-active' : ''}`} style={{ height: 28, padding: '0 10px' }}>{l.n}</a>)}</div>
        <div>
          <p className="zl-eyebrow">Bab {n}</p>
          <h1 className="display-m zl-zh">{z(lesson.zh)}</h1>
          <p className="body zl-muted">{lesson.id} · {lesson.theme}</p>
        </div>
        <ol className="zl-steps">
          {STEPS.map((s, i) => {
            const done = state.done.includes(s.id);
            return (
              <li key={s.id}>
                <a href={`#/lesson/${n}/${s.id}`} className={`zl-step ${done ? 'is-done' : ''} ${step === s.id ? 'is-current' : ''}`}>
                  <span className="zl-step__num">{done ? <Check size={14} weight="bold" /> : i + 1}</span>
                  <span className="zl-step__title">{s.title} <span className="zl-zh zl-faint">{s.zh}</span></span>
                  <span className="zl-step__desc">{s.desc}{s.id === 'cek' && state.check !== undefined ? ` Skor terakhir ${pct(state.check)}.` : ''}</span>
                </a>
              </li>
            );
          })}
        </ol>
        {state.check !== undefined && state.check >= 0.8 && <p className="zl-badge zl-badge--ok" style={{ alignSelf: 'flex-start' }}><CheckCircle size={14} weight="fill" />Bab siap</p>}
      </aside>
      <section className="zl-lesson__stage">{body ?? <LessonOverview n={n} state={state} />}</section>
    </div>
  );
}

function LessonOverview({ n, state }: { n: number; state: LessonState }) {
  const c = content();
  const prog = useProgress();
  const words = c.words.filter(w => w.lesson === n);
  const intro = words.filter(w => prog.words.has(w.id)).length;
  const ink = words.filter(w => mastery(w.id) === 'dikuasai').length;
  const next = STEPS.find(s => !state.done.includes(s.id)) ?? STEPS[0];
  return (
    <div className="zl-stack zl-gap-6">
      <div className="zl-row-flex zl-gap-6 zl-wrap">
        <Stat label="Kata" value={`${intro}/${words.length}`} sub="sudah dikenalkan" />
        <Stat label="Tinta" value={`${ink}`} sub="kata dikuasai" />
        <Stat label="Pola" value={`${c.grammar.filter(g => g.lesson === n).length}`} sub="kartu grammar" />
        <Stat label="Bacaan" value={`${c.texts.filter(t => t.lesson === n).length}`} sub="teks orisinal" />
      </div>
      <div className="zl-row-flex zl-gap-3 zl-wrap">
        <button className="zl-btn zl-btn--primary zl-btn--xl" onClick={() => go(`/lesson/${n}/${next.id}`)}>Lanjut ke {next.title}<ArrowRight size={18} /></button>
        <a className="zl-btn zl-btn--secondary zl-btn--xl" href={`#/hafal/${n}`}><Cards size={18} />Hafal kata Bab {n}</a>
        {content().texts.filter(t => t.genre === 'panjang' && t.lesson === n).map(t => <a key={t.id} className="zl-btn zl-btn--secondary zl-btn--xl" href={`#/read/${t.id}`}><Headphones size={18} />Cerita panjang Bab {n}</a>)}
      </div>
      <div>
        <p className="title-s" style={{ marginBottom: 8 }}>Kosakata bab ini</p>
        <div className="zl-lesson__words">{words.map(w => <a key={w.id} href={`#/dict/word/${encodeURIComponent(w.id)}`} className={`zl-zh ${mastery(w.id) === 'sedang' ? 'zl-m-sedang' : mastery(w.id) === 'baru' ? 'zl-faint' : ''}`} title={w.arti}><Hz t={w.f[0]} s={w.fs[0]} /></a>)}</div>
      </div>
      {words.some(w => !prog.words.has(w.id)) && (
        <button className="zl-btn zl-btn--ghost zl-btn--sm" style={{ alignSelf: 'flex-start' }} onClick={async () => { if (confirm(`Tandai semua kata Bab ${n} sebagai sudah dikenal? Gunakan ini hanya untuk bab yang memang sudah kamu kuasai.`)) { await markKnown(words.filter(w => !prog.words.has(w.id)), 'sedang'); toast('Ditandai sebagai sudah dikenal (pensil).'); } }}>Saya sudah menguasai bab ini</button>
      )}
    </div>
  );
}
function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return <div className="zl-stat"><span className="zl-eyebrow">{label}</span><span className="display-m zl-num">{value}</span><span className="body-s zl-faint">{sub}</span></div>;
}

// ---------------- Kenali ----------------
function ToneIntro() {
  const tones = [
    { t: 1, py: 'mā', zh: '媽', d: 'Tinggi dan datar, seperti menyanyikan nada panjang.' },
    { t: 2, py: 'má', zh: '麻', d: 'Naik dari tengah ke atas, seperti bertanya "hah?".' },
    { t: 3, py: 'mǎ', zh: '馬', d: 'Rendah, turun lalu sedikit naik. Di tengah kalimat sering hanya rendah.' },
    { t: 4, py: 'mà', zh: '罵', d: 'Turun tajam dari atas, seperti memberi perintah.' },
    { t: 5, py: 'ma', zh: '嗎', d: 'Nada netral: pendek dan ringan, tanpa tanda.' },
  ];
  return (
    <div className="zl-panel zl-panel--pad zl-stack zl-gap-3">
      <p className="title-m">Empat nada + nada netral</p>
      <p className="body zl-muted">Suku kata yang sama dengan nada berbeda adalah kata yang berbeda. Ketuk untuk mendengar. Warna nada ini dipakai di seluruh 字路 (bisa dimatikan di Pengaturan).</p>
      <div className="zl-tonegrid">{tones.map(x => <button key={x.t} className="zl-tonecard" onClick={() => speak(x.zh)}><span className={`display-m zl-py t${x.t}`}>{x.py}</span><span className="title-s">{x.t === 5 ? 'Netral' : `Nada ${x.t}`}</span><span className="body-s zl-muted">{x.d}</span></button>)}</div>
      <p className="body-s zl-muted">Perubahan nada yang ditulis di buku: 不 menjadi <b>bú</b> sebelum nada 4 (不是 búshì); 一 menjadi <b>yí</b> sebelum nada 4 dan <b>yì</b> sebelum nada lain (一個 yí ge, 一本 yì běn), tetapi tetap <b>yī</b> saat berhitung atau menyebut tanggal. Dua nada 3 berturutan dibaca nada 2 + nada 3 (你好 → ní hǎo) walaupun tetap ditulis nǐ hǎo.</p>
    </div>
  );
}

function Kenali({ n, onDone }: { n: number; onDone: () => void }) {
  const c = content();
  const prog = useProgress();
  const remaining = c.words.filter(w => w.lesson === n && !prog.words.has(w.id));
  const [batch, setBatch] = useState(() => remaining.slice(0, 6));
  const [i, setI] = useState(0);
  if (!batch.length) return (
    <div className="zl-stack zl-gap-4">
      {n === 0 && <ToneIntro />}
      <p className="title-l">Semua kata Bab {n} sudah dikenalkan.</p>
      <p className="body zl-muted">Kata-kata ini sekarang muncul di Sesi Hari Ini sesuai jadwal ulang.</p>
      <button className="zl-btn zl-btn--primary zl-btn--lg" style={{ alignSelf: 'flex-start' }} onClick={() => { onDone(); go(`/lesson/${n}/pahami`); }}>Lanjut ke Pahami<ArrowRight size={16} /></button>
    </div>
  );
  const w = batch[i];
  const ex = c.sentences.find(s => s.lesson <= n && s.tokens.some(t => t.w === w.id && !t.mo));
  return (
    <div className="zl-stack zl-gap-4">
      {n === 0 && i === 0 && <ToneIntro />}
      <p className="body-s zl-muted zl-num">Kelompok ini: {i + 1} / {batch.length} · sisa {remaining.length} kata di Bab {n}</p>
      <div className="zl-panel zl-panel--pad zl-intro">
        <Hz t={w.f.join(' / ')} s={w.fs.join(' / ')} className="zl-ex__hanzi" />
        <span className="zl-row-flex zl-gap-2"><Py {...wordPy(w)} className="title-l" /><AudioBtn text={w.f[0]} size="md" /></span>
        <p className="title-m">{w.arti}</p>
        {w.m && <p className="body zl-muted">Kata satuan: {w.m.map(m => <Hz key={m} t={`一${m}${w.f[0]}`} />)}</p>}
        {ex && <div className="zl-intro__ex"><Hz t={ex.zh} s={ex.zhs} className="zl-intro__sentence" /><AudioBtn text={ex.zh} /><p className="body-s zl-muted">{ex.tr}</p></div>}
      </div>
      <div className="zl-row-flex zl-gap-2">
        <button className="zl-btn zl-btn--secondary" disabled={i === 0} onClick={() => setI(i - 1)}><ArrowLeft size={16} />Sebelumnya</button>
        {i + 1 < batch.length
          ? <button className="zl-btn zl-btn--primary" autoFocus onClick={() => { setI(i + 1); speak(batch[i + 1].f[0]); }}>Berikutnya<ArrowRight size={16} /></button>
          : <button className="zl-btn zl-btn--primary" onClick={async () => {
            for (const x of batch) await introduceWord(x, { writing: writingChars(x) });
            toast(`${batch.length} kata masuk antrian. Sekarang dilatih sebentar.`);
            go(`/session?words=${batch.map(x => encodeURIComponent(x.id)).join(',')}`);
            setBatch([]);
          }}>Simpan & latih kelompok ini<ArrowRight size={16} /></button>}
      </div>
    </div>
  );
}

// ---------------- Pahami ----------------
function Pahami({ n, onDone }: { n: number; onDone: () => void }) {
  const c = content();
  const gs = c.grammar.filter(g => g.lesson === n);
  const [i, setI] = useState(0);
  if (!gs.length) return <div className="zl-stack zl-gap-4"><p className="body">Bab {n} tidak punya pola grammar baru; fokusnya pelafalan, angka, dan kata ganti.</p><button className="zl-btn zl-btn--primary" style={{ alignSelf: 'flex-start' }} onClick={() => { onDone(); go(`/lesson/${n}/baca`); }}>Lanjut ke Baca<ArrowRight size={16} /></button></div>;
  const g = gs[i];
  return (
    <div className="zl-stack zl-gap-4">
      <p className="body-s zl-muted zl-num">Pola {i + 1} / {gs.length}</p>
      <div className="zl-panel zl-panel--pad zl-stack zl-gap-3">
        <p className="title-l">{g.title}</p>
        <p className="zl-zh title-m zl-accent">{g.pattern.join('　·　')}</p>
        <p className="body">{g.fungsi}</p>
        <div className="zl-prose body">{g.penjelasan.split('\n').filter(Boolean).map((p, k) => <p key={k}>{p}</p>)}</div>
        {g.contoh.slice(0, 4).map((x, k) => <p key={k} className="body"><Hz t={x.zh} /> <AudioBtn text={x.zh.replace('——', '。')} /> <span className="zl-muted">{x.id}</span></p>)}
        <a className="zl-link body-s" href={`#/dict/grammar/${g.id}`}>Kartu pola lengkap (kesalahan umum, perbandingan)</a>
      </div>
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <button className="zl-btn zl-btn--primary" onClick={async () => { await ensureGrammar(g.id); go(`/session?grammar=${g.id}`); }}>Drill pola ini</button>
        {i + 1 < gs.length ? <button className="zl-btn zl-btn--secondary" onClick={() => setI(i + 1)}>Pola berikutnya<ArrowRight size={16} /></button>
          : <button className="zl-btn zl-btn--secondary" onClick={async () => { for (const x of gs) await ensureGrammar(x.id); onDone(); go(`/lesson/${n}/baca`); }}>Selesai, lanjut ke Baca<ArrowRight size={16} /></button>}
      </div>
    </div>
  );
}

// ---------------- Baca ----------------
function Baca({ n, onDone }: { n: number; onDone: () => void }) {
  const c = content();
  const z = useZh();
  const ts = c.texts.filter(t => t.lesson === n);
  const [read, setRead] = useState<Set<string>>(new Set());
  useEffect(() => { db.texts.toArray().then(r => setRead(new Set(r.filter(x => x.completedAt).map(x => x.textId)))).catch(() => {}); }, []);
  const picks = ts.filter(t => t.mode === 'strict' && t.level <= 2).slice(0, 3);
  const doneCount = picks.filter(t => read.has(t.id)).length;
  return (
    <div className="zl-stack zl-gap-4">
      <p className="body">Baca 2–3 teks ini sampai selesai dan jawab pertanyaannya. Semuanya hanya memakai kata sampai Bab {n}.</p>
      <div className="zl-panel zl-list">
        {picks.map(t => <a key={t.id} href={`#/read/${t.id}`} className="zl-row"><span className="zl-stack zl-grow"><Hz t={t.title} s={t.titleS} className="title-s" /><span className="body-s zl-faint">{GENRE[t.genre] ?? t.genre} · {t.chars} 字</span></span>{read.has(t.id) ? <CheckCircle size={18} weight="fill" style={{ color: 'var(--ok-700)' }} /> : <ArrowRight size={14} className="zl-faint" />}</a>)}
        {!picks.length && <p className="zl-row body-s zl-faint">Belum ada bacaan untuk bab ini.</p>}
      </div>
      {ts.length > picks.length && <p className="body-s zl-muted">Bacaan lain di bab ini: {ts.filter(t => !picks.includes(t)).map(t => <a key={t.id} className="zl-link" style={{ marginRight: 8 }} href={`#/read/${t.id}`}>{z(t.title, t.titleS)}</a>)}</p>}
      <button className="zl-btn zl-btn--primary" style={{ alignSelf: 'flex-start' }} disabled={doneCount < Math.min(2, picks.length)} onClick={() => { onDone(); go(`/lesson/${n}/gunakan`); }}>{doneCount < Math.min(2, picks.length) ? `Selesaikan ${Math.min(2, picks.length) - doneCount} bacaan lagi` : 'Lanjut ke Gunakan'}<ArrowRight size={16} /></button>
    </div>
  );
}

// ---------------- Gunakan / Cek: in-page runner ----------------
function Runner({ items: raw, onFinish, label }: { items: SessionItem[]; onFinish: (ok: number, n: number) => void; label: string }) {
  const items = useMemo(() => adaptList(raw), [raw]);
  const [i, setI] = useState(0);
  const [ok, setOk] = useState(0);
  if (!items.length) return <p className="body zl-faint">Belum cukup materi untuk latihan ini.</p>;
  const it = items[i] as Exercise;
  const next = async (r: ExResult | null) => {
    let k = ok;
    if (r) {
      if (it.trace !== 'X') { if (it.trace === 'G') await ensureGrammar(it.itemId); await review(it.itemId, it.trace, r.rating, { ex: it.kind, correct: r.correct, toneOk: r.toneOk }); }
      if (r.errorKind) await logError(r.errorKind, it.itemId, it.kind);
      if (r.correct) { k = ok + 1; setOk(k); }
    }
    if (i + 1 >= items.length) onFinish(k, items.length); else setI(i + 1);
  };
  return (
    <div className="zl-stack zl-gap-2">
      <div className="zl-row-flex" style={{ justifyContent: 'space-between' }}><span className="body-s zl-muted">{label}</span><span className="body-s zl-muted zl-num">{i + 1} / {items.length}</span></div>
      <div className="zl-progress"><span style={{ width: `${(i / items.length) * 100}%` }} /></div>
      <ExerciseView key={it.key} item={it} onNext={next} overridesLeft={1} />
    </div>
  );
}

function Gunakan({ n, onDone }: { n: number; onDone: () => void }) {
  const c = content();
  const items = useMemo(() => {
    const ss = shuffle(c.sentences.filter(s => s.lesson === n && s.tokens.filter(t => !t.p).length >= 3));
    const out: Exercise[] = [];
    ss.slice(0, 3).forEach(s => out.push(reorderEx(s, s.src.startsWith('g:') ? s.src.slice(2) : s.id, s.src.startsWith('g:') ? 'G' : 'P')));
    ss.slice(3, 6).forEach(s => { const f = fillEx(s); if (f) out.push(f); });
    ss.slice(6, 8).forEach(s => out.push(translateZhEx(s, s.src.startsWith('g:') ? s.src.slice(2) : s.id, s.src.startsWith('g:') ? 'G' : 'P')));
    c.grammar.filter(g => g.lesson === n).forEach(g => out.push(grammarExercise(g)));
    return interleave(out.map(e => (e.trace === 'P' && !c.wordById.has(e.itemId) ? { ...e, trace: 'X' as const } : e))).slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  const [result, setResult] = useState<{ ok: number; n: number } | null>(null);
  if (result) return <div className="zl-stack zl-gap-3"><p className="title-l">{result.ok} / {result.n} benar</p><button className="zl-btn zl-btn--primary" style={{ alignSelf: 'flex-start' }} onClick={() => go(`/lesson/${n}/cek`)}>Lanjut ke Cek<ArrowRight size={16} /></button></div>;
  return <Runner items={items} label="Latihan produksi" onFinish={(ok, total) => { setResult({ ok, n: total }); onDone(); }} />;
}

function Cek({ n, onDone }: { n: number; onDone: (score: number) => void }) {
  const c = content();
  const items = useMemo(() => {
    const ws = shuffle(c.words.filter(w => w.lesson === n));
    const traces: Trace[] = ['R', 'P', 'T', 'A'];
    const out: Exercise[] = ws.slice(0, 6).map((w, k) => wordExercise(w, traces[k % 4], 2));
    const gs = c.grammar.filter(g => g.lesson === n);
    if (gs.length) out.push(grammarExercise(rand(gs)), grammarExercise(rand(gs)));
    const ss = c.sentences.filter(s => s.lesson === n);
    if (ss.length) { const s = rand(ss); out.push({ ...reorderEx(s, s.id), trace: 'X' }); }
    const w = ws.find(x => sentencesFor(x.id, n).length);
    if (w) { const f = fillEx(rand(sentencesFor(w.id, n)), w.id); if (f) out.push(f); }
    return interleave(out).slice(0, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  const [result, setResult] = useState<number | null>(null);
  if (result !== null) return (
    <div className="zl-stack zl-gap-3">
      <p className="display-m zl-num">{pct(result)}</p>
      <p className="body">{result >= 0.8 ? `Bab ${n} siap. Kata-katanya tetap muncul di sesi harian sesuai jadwal.` : 'Belum 80%. Bab berikutnya tetap bisa dibuka — skor ini hanya saran. Coba ulang Pahami atau Gunakan dulu.'}</p>
      <div className="zl-row-flex zl-gap-2">{n < 8 && <a className="zl-btn zl-btn--primary" href={`#/lesson/${n + 1}`}>Bab {n + 1}<ArrowRight size={16} /></a>}<a className="zl-btn zl-btn--secondary" href="#/">Hari ini</a></div>
    </div>
  );
  return <Runner items={items} label="Kuis campuran" onFinish={(ok, total) => { const s = ok / total; setResult(s); onDone(s); }} />;
}
