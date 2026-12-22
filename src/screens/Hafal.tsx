import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Cards, Check, Exam, Lightning, PencilLine, Play, Shuffle, SquaresFour, Star, Target, Timer, Trophy, ArrowCounterClockwise, SkipForward, SlidersHorizontal, CheckCircle } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { go } from '../lib/router';
import { introduceWord, logError, progress, Rating, recordLookup, resolveErrors, review, useProgress } from '../lib/srs';
import { speak, stopSpeech } from '../lib/speech';
import { writingChars } from '../lib/session';
import { useSettings, setSettings } from '../lib/settings';
import { groupDecks, saveCheck, passDeck, nextLessonDeck, ASK_LABEL, ASK_SHORT, type Ask, answerLabel, pinyinOptions, plainPy, soundAlikes, ALL_Q, applyPreset, Q_FOCUS, TYPED_Q, babState, deck as getDeck, hafal, hafalExercise, isStarred, lookalikes, noteWrong, opts as getOpts, PRESETS, presetActive, Q_LABEL, reviewSet, setBab, setHafal, setOpts, setRecord, stageKind, steps as getSteps, toggleStar, traceFor, useHafal, weakWords, type Deck, type QKind } from '../lib/hafal';
import { examPassed, PASS_SCORE, cardTally, markCard, newCardReview, undoCard, type CardReview, type Mark, answerDrill, checkGroups, currentId, drillDone, groupEndingAt, knowDrill, newDrill, parseSteps, reviewTooWeak, shuffleWith, skipDrill, stepIndex, stepsKey, wordsBefore, type DrillState } from '../lib/hafalCore';
import type { Exercise } from '../lib/exercises';
import type { SessionItem } from '../lib/session';
import type { Word } from '../lib/types';
import { ExerciseView, readingLabel, type ExResult } from '../components/ExerciseView';
import { AudioBtn, Empty, Hz, Py, Seg, wordPy, pct, toast } from '../components/ui';

// ================================================================ routing
export function Hafal({ deck, mode, query }: { deck?: string; mode?: string; query: URLSearchParams }) {
  useHafal();
  useProgress();
  if (!deck) return <HafalHome />;
  const d = getDeck(deck);
  if (!d.words.length) return <div className="zl-page zl-page--narrow"><BackLink to="/hafal" label="Hafal" /><Empty icon={<Cards size={20} />} title={d.id === 'bintang' ? 'Belum ada kata berbintang.' : d.id === 'lemah' ? 'Belum ada kata lemah.' : 'Dek ini kosong.'}>{d.id === 'bintang' ? 'Tandai bintang pada kartu kata atau di mode Kartu.' : d.id === 'lemah' ? 'Kata yang sering salah atau hampir lupa akan muncul di sini.' : null}</Empty></div>;
  const ids = query.get('ids')?.split(',').filter(Boolean);
  const stepsQ = query.get('steps');
  const stepSel = stepsQ && d.ladder ? parseSteps(stepsQ).filter(i => i < getSteps(d).length) : null;
  const bookPos = new Map(content().words.map((w, i) => [w.id, i]));
  const words = ids ? ids.map(id => content().wordById.get(id)!).filter(Boolean).sort((a, b) => bookPos.get(a.id)! - bookPos.get(b.id)!) : stepSel?.length ? stepSel.flatMap(i => getSteps(d)[i]) : d.words;
  switch (mode) {
    case 'belajar': return <StepRun key={deck} d={d} />;
    case 'langkah': return <RepeatStep key={query.toString()} d={d} step={Number(query.get('n') ?? 0)} />;
    case 'kuis': return <FreeDrill key={query.toString()} d={d} words={words} />;
    case 'ujian': return <ExamRun key={query.toString()} d={d} words={words} check={stepSel?.length ? stepsKey(stepSel) : undefined} />;
    case 'kartu': return <FlashRun key={query.toString()} d={d} words={words} query={query} />;
    case 'cocok': return <MatchRun key={query.toString()} d={d} words={words} />;
    case 'sprint': return <SprintRun key={query.toString()} d={d} words={words} />;
    default: return <DeckPage d={d} />;
  }
}

function BackLink({ to, label }: { to: string; label: string }) {
  return <a href={'#' + to} className="zl-btn zl-btn--ghost zl-btn--sm" style={{ alignSelf: 'flex-start' }}><ArrowLeft size={14} />{label}</a>;
}

/** Lessons have a "bab" exam; word-class and theme decks an exam of the group. */
const examName = (d: Deck) => (/^\d+$/.test(d.id) || d.id === 'kelas' ? 'Ujian bab' : 'Ujian kelompok');

const deckNoun = (d: Deck) => (examName(d) === 'Ujian bab' ? 'bab' : 'kelompok');
const isPassed = (d: Deck) => (babState(d.id).exam?.best ?? 0) >= PASS_SCORE;

const deckHref = (id: string, mode?: string, q = '') => `#/hafal/${id}${mode ? '/' + mode : ''}${q ? '?' + q : ''}`;

// ================================================================ home
export function HafalHome() {
  const st = useHafal();
  const weak = useMemo(() => weakWords(20).length, []);
  const last = st.last && st.last.deck !== 'lemah' && st.last.deck !== 'bintang' ? getDeck(st.last.deck) : null;
  return (
    <div className="zl-page">
      <header className="zl-pagehead">
        <p className="zl-eyebrow">Latihan · Hafal Hanzi</p>
        <h1 className="display-l">記漢字</h1>
        <p className="body-l zl-muted">Hafalkan kosakata {st.group === 'jenis' ? 'per jenis kata' : st.group === 'tema' ? 'per tema' : st.group === 'mirip' ? 'per kelompok mirip' : 'per bab'} sedikit demi sedikit: {st.size} kata baru, kuis sampai hafal{st.opts.review ? ', ulang acak' : ''}, lalu tambah lagi. Di akhir {st.group === 'bab' ? 'bab' : 'kelompok'} ada ujian.</p>
      </header>
      <div className="zl-hf-top">
        {last && last.ladder && <ContinueCard d={last} />}
        <a className="zl-modecard" href={deckHref('lemah')}><span className="zl-modecard__icon"><Target size={20} /></span><span className="title-m">Kata lemahku</span><span className="body-s zl-muted">{weak ? `${weak} kata sering salah atau hampir lupa` : 'Belum ada — bagus.'}</span></a>
        <a className="zl-modecard" href={deckHref('bintang')}><span className="zl-modecard__icon"><Star size={20} /></span><span className="title-m">Berbintang</span><span className="body-s zl-muted">{st.stars.length} kata yang kamu tandai</span></a>
      </div>
      <OptsPanel />
      <GroupBar />
      <div className="zl-hf-grid">
        {groupDecks(st.group, st.scope, st.mirip).map(id => getDeck(id)).filter(d => d.words.length > (st.group === 'mirip' ? 1 : 0)).map(d => <BabCard key={d.id} d={d} />)}
      </div>
      {st.group === 'bab' && <GabunganPicker />}
    </div>
  );
}

function ContinueCard({ d: last }: { d: Deck }) {
  // a lesson that is finished and passed: move on to the next one
  const next = babState(last.id).learned >= last.words.length && isPassed(last) ? nextLessonDeck(last.id) : null;
  const d = next ? getDeck(next) : last;
  const b = babState(d.id);
  const st = getSteps(d);
  const i = stepIndex(st.map(s => s.length), b.learned);
  const label = i >= st.length ? examName(d) : b.reviewDue && getOpts().review ? `Ulang acak, lalu langkah ${i + 1}` : `Langkah ${i + 1} dari ${st.length}`;
  return (
    <a className="zl-modecard zl-hf-continue" href={i >= st.length ? deckHref(d.id, 'ujian') : deckHref(d.id, 'belajar')}>
      <span className="zl-modecard__icon"><Play size={20} weight="fill" /></span>
      <span className="title-m">Lanjutkan {d.title}</span>
      <span className="body-s zl-accent">{label}</span>
      <span className="body-s zl-muted zl-num">{b.learned}/{d.words.length} kata</span>
    </a>
  );
}

function Dots({ d }: { d: Deck }) {
  const b = babState(d.id);
  const st = getSteps(d);
  const done = stepIndex(st.map(s => s.length), b.learned);
  return <span className="zl-hf-dots" aria-label={`${done} dari ${st.length} langkah selesai`}>{st.map((_, i) => <span key={i} className={i < done ? 'is-done' : i === done ? 'is-now' : ''} />)}</span>;
}

function BabCard({ d }: { d: Deck }) {
  const b = babState(d.id);
  const finished = b.learned >= d.words.length;
  return (
    <a className={`zl-hf-bab ${finished ? 'is-finished' : ''}`} href={deckHref(d.id)}>
      <span className="zl-row-flex zl-gap-2" style={{ justifyContent: 'space-between' }}>
        <span className="title-m">{d.title}</span>
        {b.exam && <span className={`zl-badge zl-num ${isPassed(d) ? 'zl-badge--ok' : ''}`} title={isPassed(d) ? 'Lulus ujian · skor terbaik' : 'Skor ujian terbaik'}><Trophy size={12} />{pct(b.exam.best)}</span>}
      </span>
      {d.zh && <span className="zl-zh zl-muted body-s">{d.zh}</span>}
      {d.note && <span className="body-s zl-faint zl-hf-bab__note">{d.note}</span>}
      <span className="zl-hf-bab__preview"><Hz t={d.words.slice(0, 6).map(w => w.f[0]).join('　')} /></span>
      <span className="zl-row-flex zl-gap-2" style={{ justifyContent: 'space-between' }}>
        <Dots d={d} />
        <span className="body-s zl-muted zl-num">{Math.min(b.learned, d.words.length)}/{d.words.length}</span>
      </span>
    </a>
  );
}

function GabunganPicker() {
  const c = content();
  const [sel, setSel] = useState<number[]>([]);
  const total = c.words.filter(w => w.lesson !== 'W' && sel.includes(w.lesson as number)).length;
  const id = 'g' + [...sel].sort((a, b) => a - b).join('-');
  return (
    <section className="zl-panel zl-panel--pad zl-stack zl-gap-3">
      <div className="zl-section-title" style={{ margin: 0 }}><h2>Gabungan bab</h2><span className="body-s zl-faint">untuk persiapan kuis atau ujian</span></div>
      <div className="zl-row-flex zl-gap-1 zl-wrap">{c.book.lessons.map(l => <button key={l.n} className={`zl-chip ${sel.includes(l.n) ? 'is-active' : ''}`} aria-pressed={sel.includes(l.n)} onClick={() => setSel(s => s.includes(l.n) ? s.filter(x => x !== l.n) : [...s, l.n])}>Bab {l.n}</button>)}</div>
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <a className={`zl-btn zl-btn--primary ${sel.length ? '' : 'is-disabled'}`} aria-disabled={!sel.length} href={sel.length ? deckHref(id) : undefined}>Buka dek ({total} kata)<ArrowRight size={16} /></a>
      </div>
    </section>
  );
}

// ================================================================ deck page
const MODE_TABS = (d: Deck) => [
  { id: 'kartu', label: 'Kartu', icon: <Cards size={18} />, what: 'Review sekali lewat, atau hafal diulang' },
  { id: 'cocok', label: 'Cocokkan', icon: <SquaresFour size={18} />, what: '6 pasangan, lawan waktu' },
  { id: 'sprint', label: 'Sprint 60 detik', icon: <Lightning size={18} />, what: 'Secepat mungkin' },
  { id: 'ujian', label: 'Ujian', icon: <Exam size={18} />, what: `${d.words.length} soal acak, tanpa bantuan` },
];

function DeckPage({ d }: { d: Deck }) {
  const st = useHafal();
  const b = babState(d.id);
  const rec = st.records[d.id] ?? {};
  return (
    <div className="zl-page zl-page--narrow">
      <BackLink to="/hafal" label="Hafal" />
      <header className="zl-pagehead">
        <p className="zl-eyebrow">{d.words.length} kata{d.zh ? ` · ` : ''}{d.zh && <span className="zl-zh">{d.zh}</span>}</p>
        <h1 className="display-m">{d.title}</h1>
        {d.note && <p className="body-l zl-muted">{d.note}</p>}
      </header>
      <AskToggle large />
      {d.ladder ? <Ladder d={d} /> : <FreeDeck d={d} />}
      {d.ladder && <StepPicker d={d} />}
      <OptsPanel compact />
      <section className="zl-stack zl-gap-3">
        <div className="zl-section-title"><h2>Mode lain</h2></div>
        <div className="zl-hf-modes">
          {MODE_TABS(d).map(m => (
            <a key={m.id} className="zl-hf-mode" href={deckHref(d.id, m.id)}>
              {m.icon}<span className="title-s">{m.label}</span><span className="body-s zl-muted">{m.what}</span>
              {m.id === 'kartu' && b.flash && <span className="body-s zl-accent zl-num">Review terakhir {b.flash.known}/{b.flash.total}</span>}
              {m.id === 'cocok' && rec.match !== undefined && <span className="body-s zl-accent zl-num">Rekor {(rec.match / 1000).toFixed(1)} dtk</span>}
              {m.id === 'sprint' && rec.sprint !== undefined && <span className="body-s zl-accent zl-num">Rekor {rec.sprint}</span>}
              {m.id === 'ujian' && b.exam && <span className="body-s zl-accent zl-num">Terbaik {pct(b.exam.best)}</span>}
            </a>
          ))}
          {/^\d+$/.test(d.id) && <a className="zl-hf-mode" href={`#/practice/write?l=${d.id}`}><PencilLine size={18} /><span className="title-s">Tulis</span><span className="body-s zl-muted">Hanzi buku tulis 漢字習寫本</span></a>}
        </div>
      </section>
    </div>
  );
}

function Ladder({ d }: { d: Deck }) {
  const b = babState(d.id);
  const st = getSteps(d);
  const lens = st.map(s => s.length);
  const cur = stepIndex(lens, b.learned);
  const finished = cur >= st.length;
  const groups = checkGroups(st.length, getOpts().checkEvery);
  const next = finished && isPassed(d) ? nextLessonDeck(d.id) : null;
  const cta = next ? { href: deckHref(next), label: `Lanjut Bab ${next}` }
    : finished ? { href: deckHref(d.id, 'ujian'), label: b.exam ? `${examName(d)} lagi` : examName(d) }
    : { href: deckHref(d.id, 'belajar'), label: b.reviewDue && getOpts().review ? `Ulang acak, lalu langkah ${cur + 1}` : b.learned === 0 ? 'Mulai langkah 1' : `Lanjut langkah ${cur + 1}` };
  return (
    <section className="zl-stack zl-gap-4">
      <div className="zl-row-flex zl-gap-3 zl-wrap">
        <a className="zl-btn zl-btn--primary zl-btn--xl" href={cta.href} autoFocus>{cta.label}<ArrowRight size={18} /></a>
        {(!finished || next) && <a className="zl-btn zl-btn--secondary zl-btn--xl" href={deckHref(d.id, 'ujian')}><Exam size={18} />{finished ? `${examName(d)} lagi` : `Langsung ${examName(d).toLowerCase()}`}</a>}
        {b.learned > 0 && <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => { if (confirm(`Mulai ${d.title} dari langkah 1 lagi? Jadwal ulang kata tetap tersimpan.`)) setBab(d.id, { learned: 0, reviewDue: false }); }}><ArrowCounterClockwise size={14} />Ulang dari awal</button>}
      </div>
      {finished && isPassed(d)
        ? <p className="zl-hf-passed body"><CheckCircle size={18} weight="fill" />Lulus ujian {pct(b.exam!.best)}. Semua {d.words.length} kata di {deckNoun(d)} ini dianggap hafal.</p>
        : !finished && isPassed(d)
          ? <p className="zl-hf-passed is-ask body"><Trophy size={18} />Kamu sudah pernah lulus ujian ({pct(b.exam!.best)}).<button className="zl-btn zl-btn--secondary zl-btn--sm" onClick={() => passDeck(d, [])}>Tandai semua hafal</button></p>
          : !finished && <p className="body-s zl-muted">Sudah bisa {deckNoun(d)} ini? Langsung ujian saja. Nilai {pct(PASS_SCORE)} ke atas = semua langkah selesai otomatis.</p>}
      <ol className="zl-hf-ladder">
        {st.map((words, i) => {
          const state = i < cur ? 'done' : i === cur ? 'now' : 'later';
          const g = groupEndingAt(groups, i);
          const gKey = g ? stepsKey(Array.from({ length: g[1] - g[0] + 1 }, (_, k) => g[0] + k)) : '';
          const gRec = g ? b.checks?.[gKey] : undefined;
          return (
            <li key={i} className={`zl-hf-step is-${state}`}>
              {i > 0 && getOpts().review && !groupEndingAt(groups, i - 1) && <span className="zl-hf-step__review body-s">{i < cur || (i === cur && !b.reviewDue) ? <><Check size={12} />ulang acak</> : <><Shuffle size={12} />ulang acak</>}</span>}
              <div className="zl-hf-step__row">
                <span className="zl-hf-step__num">{state === 'done' ? <Check size={14} weight="bold" /> : i + 1}</span>
                <span className="zl-hf-step__words"><Hz t={words.map(w => w.f[0]).join('・')} /></span>
                {state === 'done' && <a className="zl-btn zl-btn--ghost zl-btn--sm" href={deckHref(d.id, 'langkah', `n=${i}`)}>Ulangi</a>}
                {state === 'later' && <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => { setBab(d.id, { learned: wordsBefore(lens, i), reviewDue: false }); go(`/hafal/${d.id}/belajar`); }}>Lompat ke sini</button>}
              </div>
              {g && (
                <div className={`zl-hf-check ${i < cur ? 'is-open' : ''}`}>
                  <Exam size={14} /><span className="body-s">Tes langkah {stepsLabel(gKey)} · {g ? st.slice(g[0], g[1] + 1).flat().length : 0} kata</span>
                  {gRec && <span className={`zl-badge zl-num ${gRec.last >= 0.9 ? 'zl-badge--ok' : ''}`}>terakhir {pct(gRec.last)}</span>}
                  {i < cur && <a className="zl-btn zl-btn--ghost zl-btn--sm" href={deckHref(d.id, 'ujian', `steps=${gKey}`)}>{gRec ? 'Tes lagi' : 'Tes'}</a>}
                </div>
              )}
            </li>
          );
        })}
        <li className={`zl-hf-step is-exam ${finished ? (isPassed(d) ? 'is-done' : 'is-now') : ''}`}>
          <div className="zl-hf-step__row"><span className="zl-hf-step__num">{finished && isPassed(d) ? <Check size={14} weight="bold" /> : <Exam size={14} />}</span><span className="title-s" style={{ flex: 1, minWidth: 0 }}>{examName(d)} · {d.words.length} kata acak</span>{b.exam && <span className={`zl-badge zl-num ${b.exam.last >= PASS_SCORE ? 'zl-badge--ok' : ''}`}>terakhir {pct(b.exam.last)}</span>}<a className="zl-btn zl-btn--ghost zl-btn--sm" href={deckHref(d.id, 'ujian')}>{b.exam ? 'Ujian lagi' : 'Mulai'}</a></div>
        </li>
      </ol>
    </section>
  );
}

function FreeDeck({ d }: { d: Deck }) {
  return (
    <section className="zl-stack zl-gap-4">
      <div className="zl-row-flex zl-gap-3 zl-wrap">
        <a className="zl-btn zl-btn--primary zl-btn--xl" href={deckHref(d.id, 'kuis')}>Kuis sampai hafal<ArrowRight size={18} /></a>
      </div>
      <p className="body-s zl-muted">Kuis mengambil 10 kata sekaligus. Setiap kata harus dijawab benar dua kali.</p>
      <div className="zl-hf-wordlist">{d.words.map(w => <a key={w.id} href={`#/dict/word/${encodeURIComponent(w.id)}`} className="zl-hf-wordchip" title={w.arti}><Hz t={w.f[0]} s={w.fs[0]} /><span className="body-s zl-muted">{w.arti}</span></a>)}</div>
    </section>
  );
}

// ================================================================ quiz engine
type QuizResult = { answered: number; correct: number; wrongIds: string[]; rightIds: string[] };

async function record(ex: Exercise, r: ExResult) {
  const w = ex.word!;
  if (!progress().words.has(w.id)) await introduceWord(w, { writing: writingChars(w) });
  const trace = traceFor(ex);
  await review(w.id, trace, r.rating, { ex: ex.kind, correct: r.correct, toneOk: r.toneOk });
  if (r.errorKind) await logError(r.errorKind, w.id, ex.kind);
  else if (r.correct && r.rating >= 3) await resolveErrors(w.id);
}

function Bar({ title, left, onExit, children }: { title: ReactNode; left?: ReactNode; onExit: () => void; children?: ReactNode }) {
  return (
    <>
      <div className="zl-session__bar">
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={onExit}><ArrowLeft size={14} />Keluar</button>
        <span className="zl-session__mode body-s zl-muted">{title}</span>
        <span className="body-s zl-muted zl-num">{left}</span>
      </div>
      {children}
    </>
  );
}

/** Small skip buttons under the exercise. */
function Tools({ children }: { children: ReactNode }) {
  return <div className="zl-hf-tools">{children}</div>;
}

/** Words must each be answered right twice (recognise, then recall). Wrong answers return. */
function DrillView({ words: given, title, onDone, onExit }: { words: Word[]; title: ReactNode; onDone: (r: QuizResult) => void; onExit: () => void }) {
  const [words] = useState(given); // frozen for the whole drill
  const byId = useMemo(() => new Map(words.map(w => [w.id, w])), [words]);
  const [d, setD] = useState<DrillState>(() => newDrill(words.map(w => w.id)));
  const id = currentId(d);
  const need = getOpts().need;
  const [turn, setTurn] = useState(0);
  const ex = useMemo(() => (id ? hafalExercise(byId.get(id)!, stageKind(byId.get(id)!, need === 1 ? 'mix' : d.stage[id] === 1 ? 1 : 0)) : null), [id, d.answered, turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = drillDone(d);
  useEffect(() => {
    if (done) onDone({ answered: d.answered, correct: d.correct, wrongIds: Object.entries(d.misses).filter(([, m]) => m > 0).map(([k]) => k), rightIds: Object.entries(d.misses).filter(([, m]) => m === 0).map(([k]) => k) });
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ex) return null;
  const segs = words.map(w => d.stage[w.id]);
  return (
    <div className="zl-session">
      <Bar title={title} left={`${segs.filter(s => s === 2).length} / ${words.length} hafal`} onExit={onExit} />
      <div className="zl-hf-segs" role="progressbar" aria-valuenow={segs.filter(s => s === 2).length} aria-valuemin={0} aria-valuemax={words.length}>
        {segs.map((s, i) => <span key={i} className={`s${s}`} />)}
      </div>
      <ExerciseView key={ex.key} item={ex} overridesLeft={2} onNext={async (r) => {
        if (!r) return;
        await record(ex, r);
        setD(x => answerDrill(x, r.correct, Math.random, need));
      }} />
      <AskToggle onChange={() => setTurn(t => t + 1)} />
      <Tools>
        <button className="zl-btn zl-btn--ghost zl-btn--sm" disabled={d.queue.length < 2} onClick={() => { setD(skipDrill); setTurn(t => t + 1); }} title="Kata pindah ke belakang, tidak dinilai"><SkipForward size={14} />Lewati</button>
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={async () => { const w = byId.get(id!)!; if (!progress().words.has(w.id)) await introduceWord(w, { writing: writingChars(w) }); await review(w.id, 'R', Rating.Good, { ex: 'hafal-known', correct: true }); setD(knowDrill); setTurn(t => t + 1); }} title="Kata ini dianggap hafal di putaran ini"><CheckCircle size={14} />Sudah tahu</button>
      </Tools>
    </div>
  );
}

/** One question per word; wrong ones are asked once more at the end (that second try is not graded for SRS). */
function SingleView({ words: given, title, retryWrong, onDone, onExit, skipAll, exam }: { words: Word[]; title: ReactNode; retryWrong: boolean; exam?: boolean; onDone: (r: QuizResult) => void; onExit: () => void; skipAll?: string }) {
  const [words] = useState(given);
  const [queue, setQueue] = useState(() => words.map(w => ({ w, retry: false })));
  const [i, setI] = useState(0);
  const res = useRef<QuizResult>({ answered: 0, correct: 0, wrongIds: [], rightIds: [] });
  const cur = queue[i];
  const [turn, setTurn] = useState(0);
  const ex = useMemo(() => (cur ? hafalExercise(cur.w, stageKind(cur.w, 'mix')) : null), [i, queue.length, turn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!cur) onDone(res.current); }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ex || !cur) return null;
  const firstPass = words.length;
  return (
    <div className="zl-session">
      <Bar title={<>{title}{cur.retry ? ' · coba lagi' : ''}</>} left={`${Math.min(i + 1, firstPass)} / ${firstPass}`} onExit={onExit} />
      <div className="zl-progress zl-session__progress"><span style={{ width: `${(Math.min(i, firstPass) / firstPass) * 100}%` }} /></div>
      <ExerciseView key={ex.key} item={ex} overridesLeft={2} onNext={async (r) => {
        if (!r) return;
        if (!cur.retry) {
          await record(ex, r);
          res.current.answered++;
          if (r.correct) { res.current.correct++; res.current.rightIds.push(cur.w.id); } else res.current.wrongIds.push(cur.w.id);
          if (!r.correct && retryWrong) setQueue(q => [...q, { w: cur.w, retry: true }]);
        }
        setI(i + 1);
      }} />
      <AskToggle onChange={() => setTurn(t => t + 1)} />
      <Tools>
        {exam
          ? <button className="zl-btn zl-btn--ghost zl-btn--sm" title="Dihitung salah, lanjut ke soal berikutnya" onClick={async () => {
            await record(ex, { correct: false, rating: Rating.Again });
            res.current.answered++; res.current.wrongIds.push(cur.w.id);
            setI(i + 1);
          }}><SkipForward size={14} />Tidak tahu</button>
          : <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => setI(i + 1)} title="Tidak dinilai"><SkipForward size={14} />Lewati soal</button>}
        {skipAll && <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => onDone(res.current)}>{skipAll}</button>}
      </Tools>
    </div>
  );
}

function IntroView({ words, title, onDone, onExit }: { words: Word[]; title: ReactNode; onDone: () => void; onExit: () => void }) {
  const [i, setI] = useState(0);
  const item: SessionItem = { key: `intro:${words[i].id}`, kind: 'intro', itemId: words[i].id, word: words[i], trace: 'X', answer: '', noStrokes: !getOpts().strokes };
  const skipRest = async () => { for (const w of words.slice(i)) if (!progress().words.has(w.id)) await introduceWord(w, { writing: writingChars(w) }); onDone(); };
  return (
    <div className="zl-session">
      <Bar title={<>{title} · kenalan</>} left={`${i + 1} / ${words.length}`} onExit={onExit} />
      <div className="zl-progress zl-session__progress"><span style={{ width: `${(i / words.length) * 100}%` }} /></div>
      <ExerciseView key={item.key} item={item} overridesLeft={0} onNext={async () => {
        const w = words[i];
        if (!progress().words.has(w.id)) await introduceWord(w, { writing: writingChars(w) });
        if (i + 1 >= words.length) onDone(); else setI(i + 1);
      }} />
      <Tools><button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={skipRest}><SkipForward size={14} />Lewati kenalan, langsung kuis</button></Tools>
    </div>
  );
}

// ================================================================ Hafal Bertahap
type Phase = { kind: 'review'; words: Word[] } | { kind: 'weak'; r: QuizResult } | { kind: 'intro'; step: number } | { kind: 'drill'; step: number } | { kind: 'stepdone'; step: number; r: QuizResult; check?: { key: string; r: QuizResult } } | { kind: 'fix'; words: Word[] } | { kind: 'check'; step: number; from: number; r: QuizResult };

function StepRun({ d }: { d: Deck }) {
  const st = getSteps(d);
  const lens = st.map(s => s.length);
  const exit = () => { stopSpeech(); go(`/hafal/${d.id}`); };
  const start = (): Phase => {
    const b = babState(d.id);
    const cur = stepIndex(lens, b.learned);
    if (cur >= st.length) return { kind: 'stepdone', step: st.length - 1, r: { answered: 0, correct: 0, wrongIds: [], rightIds: [] } };
    if (b.reviewDue && b.learned > 0 && getOpts().review) return { kind: 'review', words: reviewSet(d, d.words.slice(0, b.learned), getOpts().reviewN) };
    return introOrDrill(cur);
  };
  /** Kenalan is skipped when switched off, or (mode "baru") when every word of the step was introduced before. */
  function introOrDrill(step: number): Phase {
    const o = getOpts();
    if (o.intro === 'lewati') return { kind: 'drill', step };
    if (o.intro === 'baru' && st[step].every(w => progress().words.has(w.id))) return { kind: 'drill', step };
    return { kind: 'intro', step };
  }
  const [ph, setPh] = useState<Phase>(start);
  const curStep = () => stepIndex(lens, babState(d.id).learned);

  if (ph.kind === 'review') return <SingleView key="review" words={ph.words} retryWrong skipAll="Lewati ulang acak" title={`${d.title} · ulang acak`} onExit={exit} onDone={(r) => {
    noteWrong(d.id, r.wrongIds, r.rightIds);
    setBab(d.id, { reviewDue: false });
    setPh(reviewTooWeak(r.answered, r.wrongIds.length) ? { kind: 'weak', r } : { kind: 'intro', step: curStep() });
  }} />;
  if (ph.kind === 'weak') {
    const ws = ph.r.wrongIds.map(id => content().wordById.get(id)!).filter(Boolean);
    return (
      <div className="zl-page zl-page--narrow zl-summary">
        <p className="zl-eyebrow">Ulang acak · {ph.r.correct}/{ph.r.answered} benar</p>
        <h1 className="display-m">Beberapa kata lama masih goyah</h1>
        <p className="body-l">Sebelum menambah kata baru, kuatkan dulu {ws.length} kata ini:</p>
        <p className="zl-hf-wordline"><Hz t={ws.map(w => w.f[0]).join('　')} /></p>
        <div className="zl-row-flex zl-gap-2 zl-wrap">
          <button className="zl-btn zl-btn--primary zl-btn--lg" autoFocus onClick={() => setPh({ kind: 'fix', words: ws })}>Kuatkan dulu<ArrowRight size={16} /></button>
          <button className="zl-btn zl-btn--secondary zl-btn--lg" onClick={() => setPh(introOrDrill(curStep()))}>Tetap lanjut</button>
        </div>
      </div>
    );
  }
  if (ph.kind === 'fix') return <DrillView key="fix" words={ph.words} title={`${d.title} · kuatkan`} onExit={exit} onDone={(r) => { noteWrong(d.id, [], r.rightIds.concat(r.wrongIds)); setPh(introOrDrill(curStep())); }} />;
  if (ph.kind === 'intro') return <IntroView key={`i${ph.step}`} words={st[ph.step]} title={`${d.title} · langkah ${ph.step + 1}/${st.length}`} onExit={exit} onDone={() => setPh({ kind: 'drill', step: ph.step })} />;
  if (ph.kind === 'drill') return <DrillView key={`d${ph.step}`} words={st[ph.step]} title={`${d.title} · langkah ${ph.step + 1}/${st.length}`} onExit={exit} onDone={(r) => {
    const learned = wordsBefore(lens, ph.step + 1);
    const last = ph.step + 1 >= st.length;
    setBab(d.id, { learned: Math.max(babState(d.id).learned, learned), reviewDue: !last && getOpts().review });
    noteWrong(d.id, r.wrongIds, r.rightIds);
    const g = getOpts().checkEvery ? groupEndingAt(checkGroups(st.length, getOpts().checkEvery), ph.step) : undefined;
    setPh(g ? { kind: 'check', step: ph.step, from: g[0], r } : { kind: 'stepdone', step: ph.step, r });
  }} />;
  if (ph.kind === 'check') {
    const key = stepsKey(Array.from({ length: ph.step - ph.from + 1 }, (_, i) => ph.from + i));
    return <CheckRun key={key} words={st.slice(ph.from, ph.step + 1).flat()} title={`${d.title} · tes langkah ${stepsLabel(key)}`} onExit={exit} onDone={(x) => {
      saveCheck(d.id, key, x.answered ? x.correct / x.answered : 0);
      noteWrong(d.id, x.wrongIds, x.rightIds);
      setBab(d.id, { reviewDue: false }); // the group test already covered the review
      setPh({ kind: 'stepdone', step: ph.step, r: ph.r, check: { key, r: x } });
    }} />;
  }

  // stepdone
  const last = ph.step + 1 >= st.length;
  const words = st[ph.step];
  const learnedNow = babState(d.id).learned;
  return (
    <div className="zl-page zl-page--narrow zl-summary">
      <p className="zl-eyebrow">{d.title} · langkah {ph.step + 1} dari {st.length}{ph.r.answered ? ` · ${ph.r.answered} soal` : ''}</p>
      <h1 className="display-l">{last ? '全部學完了！' : '記住了！'}</h1>
      <ul className="zl-summary__lines">
        <li><span className="zl-eyebrow">Hafal di langkah ini</span><span className="zl-hf-wordline">{words.map(w => <Hz key={w.id} t={w.f[0]} className="zl-summary__ink" />)}</span></li>
        {ph.r.wrongIds.length > 0 && <li><span className="zl-eyebrow">Sempat salah</span><span className="zl-hf-wordline">{ph.r.wrongIds.map(id => content().wordById.get(id)!).filter(Boolean).map(w => <StarWord key={w.id} w={w} />)}</span></li>}
        {ph.check && <li><span className="zl-eyebrow">Tes langkah {stepsLabel(ph.check.key)}</span><span className="zl-num">{ph.check.r.correct}/{ph.check.r.answered} benar ({pct(ph.check.r.answered ? ph.check.r.correct / ph.check.r.answered : 0)}){ph.check.r.wrongIds.length ? ' · kata yang salah masuk Kata lemahku' : ' · semua benar'}</span></li>}
        <li><span className="zl-eyebrow">Progres bab</span><span className="zl-num">{learnedNow}/{d.words.length} kata · <Dots d={d} /></span></li>
      </ul>
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        {last
          ? <a className="zl-btn zl-btn--primary zl-btn--lg" href={deckHref(d.id, 'ujian')} autoFocus>{examName(d)} ({d.words.length} kata)<ArrowRight size={16} /></a>
          : getOpts().review && !ph.check
            ? <button className="zl-btn zl-btn--primary zl-btn--lg" autoFocus onClick={() => setPh({ kind: 'review', words: reviewSet(d, d.words.slice(0, babState(d.id).learned), getOpts().reviewN) })}>Ulang acak, lalu langkah {ph.step + 2}<ArrowRight size={16} /></button>
            : <button className="zl-btn zl-btn--primary zl-btn--lg" autoFocus onClick={() => setPh(introOrDrill(ph.step + 1))}>Lanjut langkah {ph.step + 2}<ArrowRight size={16} /></button>}
        <a className="zl-btn zl-btn--secondary zl-btn--lg" href={deckHref(d.id)}>Selesai dulu</a>
      </div>
      {!last && getOpts().review && !ph.check && <p className="body-s zl-faint">Kalau berhenti sekarang, ulang acak menunggu saat kamu kembali.</p>}
    </div>
  );
}

function CheckRun({ words, title, onDone, onExit }: { words: Word[]; title: string; onDone: (r: QuizResult) => void; onExit: () => void }) {
  const [order] = useState(() => shuffleWith(words));
  return <SingleView words={order} retryWrong title={title} onExit={onExit} onDone={onDone} skipAll="Lewati tes ini" />;
}

function StarWord({ w }: { w: Word }) {
  const st = useHafal();
  const on = st.stars.includes(w.id);
  return <button className={`zl-hf-starword ${on ? 'is-on' : ''}`} onClick={() => toggleStar(w.id)} aria-pressed={on} title={on ? 'Hapus bintang' : 'Tandai bintang'}><Hz t={w.f[0]} /><Star size={12} weight={on ? 'fill' : 'regular'} /></button>;
}

function RepeatStep({ d, step }: { d: Deck; step: number }) {
  const st = getSteps(d);
  const words = st[Math.max(0, Math.min(st.length - 1, step))];
  const [r, setR] = useState<QuizResult | null>(null);
  const exit = () => { stopSpeech(); go(`/hafal/${d.id}`); };
  if (!r) return <DrillView words={words} title={`${d.title} · ulangi langkah ${step + 1}`} onExit={exit} onDone={(x) => { noteWrong(d.id, x.wrongIds, x.rightIds); setR(x); }} />;
  return <QuizSummary title="Langkah diulang" r={r} d={d} />;
}

function FreeDrill({ d, words }: { d: Deck; words: Word[] }) {
  const [round, setRound] = useState(0);
  const [order] = useState(() => shuffleWith(words)); // frozen: the deck list is rebuilt on every progress update
  const batch = order.slice(round * 10, round * 10 + 10);
  const [r, setR] = useState<QuizResult | null>(null);
  const exit = () => { stopSpeech(); go(`/hafal/${d.id}`); };
  if (!r) return <DrillView key={round} words={batch} title={`${d.title} · kuis`} onExit={exit} onDone={(x) => { noteWrong(d.id, x.wrongIds, x.rightIds); setR(x); }} />;
  const more = (round + 1) * 10 < order.length;
  return <QuizSummary title="Kuis selesai" r={r} d={d} extra={more ? <button className="zl-btn zl-btn--primary zl-btn--lg" autoFocus onClick={() => { setR(null); setRound(round + 1); }}>10 kata berikutnya<ArrowRight size={16} /></button> : undefined} />;
}

function ExamRun({ d, words, check }: { d: Deck; words: Word[]; check?: string }) {
  const [order] = useState(() => shuffleWith(words)); // frozen: the deck list is rebuilt on every progress update
  const [r, setR] = useState<QuizResult | null>(null);
  const full = !check && d.ladder && words.length === d.words.length; // the whole deck, not a selection
  const exit = () => { stopSpeech(); go(`/hafal/${d.id}`); };
  const title = check ? `${d.title} · tes langkah ${stepsLabel(check)}` : `${d.title} · ujian`;
  if (!r) return <SingleView words={order} exam retryWrong={false} title={title} onExit={exit} onDone={(x) => {
    const score = x.answered ? x.correct / x.answered : 0;
    if (x.answered === words.length) {
      if (check) saveCheck(d.id, check, score);
      else { const b = babState(d.id); setBab(d.id, { exam: { last: score, best: Math.max(score, b.exam?.best ?? 0), at: Date.now() } }); }
    }
    if (full && examPassed(x.correct, order.length)) passDeck(d, x.rightIds.map(id => content().wordById.get(id)!).filter(Boolean)).catch(() => {});
    noteWrong(d.id, x.wrongIds, x.rightIds);
    setR(x);
  }} />;
  return <QuizSummary title={check ? `Hasil tes langkah ${stepsLabel(check)}` : 'Hasil ujian'} r={r} d={d} exam pass={full ? examPassed(r.correct, order.length) : undefined} />;
}

/** "0-2" → "1–3", "0,3" → "1, 4" (steps are shown 1-based). */
const stepsLabel = (key: string) => (/^\d+-\d+$/.test(key) ? key.split('-').map(n => Number(n) + 1).join('–') : parseSteps(key).map(n => n + 1).join(', '));

function QuizSummary({ title, r, d, exam, pass, extra }: { title: string; r: QuizResult; d: Deck; exam?: boolean; pass?: boolean; extra?: ReactNode }) {
  const c = content();
  const wrong = r.wrongIds.map(id => c.wordById.get(id)!).filter(Boolean);
  const score = r.answered ? r.correct / r.answered : 0;
  const next = pass ? nextLessonDeck(d.id) : null;
  return (
    <div className="zl-page zl-page--narrow zl-summary">
      <p className="zl-eyebrow">{d.title} · {title}</p>
      {exam ? <h1 className="display-l zl-num">{pct(score)}</h1> : <h1 className="display-l">做得好！</h1>}
      <p className="body-l">{exam ? `${r.correct} dari ${r.answered} benar.` : `${r.answered} jawaban, ${r.correct} benar.`}{exam && pass === undefined && score < 0.7 ? ' Kata yang salah sudah masuk dek Kata lemahku.' : ''}</p>
      {pass === true && <p className="zl-hf-passed body"><CheckCircle size={18} weight="fill" />Lulus. Semua {d.words.length} kata di {deckNoun(d)} ini sekarang dianggap hafal{wrong.length ? '; yang salah tetap masuk Kata lemahku' : ''}.</p>}
      {pass === false && <p className="body zl-muted">Belum lulus: butuh {Math.ceil(d.words.length * PASS_SCORE)} dari {d.words.length} benar ({pct(PASS_SCORE)}). Latih yang salah dulu, lalu ujian lagi.</p>}
      {wrong.length > 0 && (
        <ul className="zl-summary__lines">
          <li><span className="zl-eyebrow">{exam ? 'Salah' : 'Sempat salah'} · ketuk untuk bintang</span><span className="zl-hf-wordline">{wrong.map(w => <StarWord key={w.id} w={w} />)}</span></li>
        </ul>
      )}
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        {extra}
        {wrong.length > 0 && <a className="zl-btn zl-btn--primary zl-btn--lg" href={deckHref(d.id, 'kuis', `ids=${wrong.map(w => encodeURIComponent(w.id)).join(',')}&r=${Date.now()}`)}>Latih yang salah<ArrowRight size={16} /></a>}
        {wrong.length > 0 && <a className="zl-btn zl-btn--secondary zl-btn--lg" href={deckHref(d.id, 'kartu', `ids=${wrong.map(w => encodeURIComponent(w.id)).join(',')}`)}>Kartu yang salah</a>}
        {next && <a className={`zl-btn ${wrong.length ? 'zl-btn--secondary' : 'zl-btn--primary'} zl-btn--lg`} href={deckHref(next)}>Lanjut Bab {next}<ArrowRight size={16} /></a>}
        <a className="zl-btn zl-btn--ghost zl-btn--lg" href={deckHref(d.id)}>Kembali ke dek</a>
      </div>
    </div>
  );
}

// ================================================================ Kartu
type Rate = 'lupa' | 'ragu' | 'ingat';

function FlashDrill({ d, words, query }: { d: Deck; words: Word[]; query: URLSearchParams }) {
  const st = useHafal();
  const [queue, setQueue] = useState<{ w: Word; again: boolean }[]>(() => (st.flashShuffle ? shuffleWith(words) : words).map(w => ({ w, again: false })));
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const startPt = useRef<{ x: number; y: number } | null>(null);
  const tally = useRef({ lupa: new Set<string>(), ragu: new Set<string>(), ingat: new Set<string>() });
  const [, force] = useState(0);
  const cur = queue[i];
  const exit = () => { stopSpeech(); go(`/hafal/${d.id}`); };

  useEffect(() => { if (cur && !flipped && st.cardDir === 'audio') speak(cur.w.f[0]); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const rate = async (r: Rate) => {
    if (!cur || !flipped) return;
    const w = cur.w;
    (['lupa', 'ragu', 'ingat'] as Rate[]).forEach(k => tally.current[k].delete(w.id));
    tally.current[r].add(w.id);
    let q = queue;
    if (r === 'lupa') {
      q = [...queue.slice(0, i + 1), ...queue.slice(i + 1, i + 4), { w, again: true }, ...queue.slice(i + 4)];
      if (progress().words.has(w.id)) await recordLookup(w.id);
      noteWrong(d.id, [w.id]);
    } else if (r === 'ragu' && !cur.again) q = [...queue, { w, again: true }];
    setQueue(q);
    setFlipped(false); setDrag({ x: 0, y: 0 });
    setI(i + 1);
    force(n => n + 1);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!flipped && cur) { setFlipped(true); speak(cur.w.f[0]); } }
      if (e.key === '1' || e.key === 'ArrowLeft') rate('lupa');
      if (e.key === '2' || e.key === 'ArrowUp') rate('ragu');
      if (e.key === '3' || e.key === 'ArrowRight') rate('ingat');
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  if (!cur) {
    const lupa = [...tally.current.lupa];
    return (
      <div className="zl-page zl-page--narrow zl-summary">
        <p className="zl-eyebrow">{d.title} · kartu · mode hafal (diulang)</p>
        <h1 className="display-l">完成！</h1>
        <p className="body-l">{tally.current.ingat.size} ingat · {tally.current.ragu.size} ragu · {lupa.length} lupa dari {words.length} kartu.</p>
        <div className="zl-row-flex zl-gap-2 zl-wrap">
          {lupa.length > 0 && <a className="zl-btn zl-btn--primary zl-btn--lg" href={deckHref(d.id, 'kuis', `ids=${lupa.map(encodeURIComponent).join(',')}`)}>Kuis yang lupa<ArrowRight size={16} /></a>}
          <a className="zl-btn zl-btn--secondary zl-btn--lg" href={deckHref(d.id, 'kartu', `mode=review&r=${Date.now()}`)}>Cek hafal (review sekali lewat)</a>
          <a className="zl-btn zl-btn--ghost zl-btn--lg" href={deckHref(d.id, 'kartu', `mode=hafal&r=${Date.now()}`)}>Ulangi kartu</a>
          <a className="zl-btn zl-btn--ghost zl-btn--lg" href={deckHref(d.id)}>Kembali ke dek</a>
        </div>
      </div>
    );
  }

  const w = cur.w;
  const onUp = () => {
    const { x, y } = drag;
    startPt.current = null;
    if (flipped && x > 90) return rate('ingat');
    if (flipped && x < -90) return rate('lupa');
    if (flipped && y < -80) return rate('ragu');
    setDrag({ x: 0, y: 0 });
    if (Math.abs(x) < 8 && Math.abs(y) < 8 && !flipped) { setFlipped(true); speak(w.f[0]); }
  };
  return (
    <div className="zl-session">
      <Bar title={`${d.title} · kartu · hafal (diulang)`} left={`${Math.min(i + 1, queue.length)} / ${queue.length}`} onExit={exit} />
      <div className="zl-progress zl-session__progress"><span style={{ width: `${(i / queue.length) * 100}%` }} /></div>
      <CardControls d={d} w={w} query={query} onDir={() => setFlipped(false)} />
      <div
        className={`zl-flash zl-hf-flash ${flipped ? 'is-flipped' : ''}`}
        style={{ translate: `${drag.x}px ${Math.min(0, drag.y)}px`, rotate: `${drag.x / 30}deg` }}
        onPointerDown={(e) => { startPt.current = { x: e.clientX, y: e.clientY }; }}
        onPointerMove={(e) => { if (startPt.current && flipped) setDrag({ x: e.clientX - startPt.current.x, y: e.clientY - startPt.current.y }); }}
        onPointerUp={onUp}
        role="button" tabIndex={0} aria-label={flipped ? 'Kartu terbuka' : 'Ketuk atau tekan Spasi untuk membalik'}
      >
        <CardFace w={w} flipped={flipped} badge={cur.again ? 'muncul lagi' : undefined} />
      </div>
      <div className="zl-hf-rate">
        <button className="zl-btn zl-btn--secondary zl-btn--xl" disabled={!flipped} onClick={() => rate('lupa')}><span className="zl-kbd">1</span>Lupa</button>
        <button className="zl-btn zl-btn--secondary zl-btn--xl" disabled={!flipped} onClick={() => rate('ragu')}><span className="zl-kbd">2</span>Ragu</button>
        <button className="zl-btn zl-btn--primary zl-btn--xl" disabled={!flipped} onClick={() => rate('ingat')}><span className="zl-kbd">3</span>Ingat</button>
      </div>
      <p className="body-s zl-faint" style={{ textAlign: 'center' }}>Geser: kanan = ingat, kiri = lupa, atas = ragu. Kartu lupa muncul lagi sebentar lagi.</p>
    </div>
  );
}


/** Kartu: "review" shows each card once to check what is learned (main mode); "hafal" repeats forgotten cards. */
function FlashRun({ d, words, query }: { d: Deck; words: Word[]; query: URLSearchParams }) {
  const st = useHafal();
  const mode = query.get('mode') === 'hafal' ? 'hafal' : query.get('mode') === 'review' ? 'review' : st.flashMode;
  return mode === 'hafal' ? <FlashDrill d={d} words={words} query={query} /> : <FlashReview d={d} words={words} query={query} />;
}

/** Restart the card run, keeping the ids filter, after a mode or order change. */
function restartCards(d: Deck, query: URLSearchParams, mode?: 'review' | 'hafal') {
  const q = new URLSearchParams();
  const ids = query.get('ids');
  if (ids) q.set('ids', ids);
  if (mode) q.set('mode', mode);
  q.set('r', String(Date.now()));
  go(`/hafal/${d.id}/kartu?${q.toString()}`);
}

function CardControls({ d, w, query, onDir }: { d: Deck; w: Word; query: URLSearchParams; onDir: () => void }) {
  const st = useHafal();
  const mode = query.get('mode') === 'hafal' ? 'hafal' : query.get('mode') === 'review' ? 'review' : st.flashMode;
  return (
    <div className="zl-stack zl-gap-2">
      <div className="zl-row-flex zl-gap-2 zl-wrap" style={{ justifyContent: 'space-between' }}>
        <Seg label="Mode kartu" value={mode} onChange={(v) => { setHafal({ flashMode: v }); restartCards(d, query, v); }} options={[{ value: 'review', label: 'Review · sekali lewat' }, { value: 'hafal', label: 'Hafal · diulang' }]} />
        <span className="zl-row-flex zl-gap-1">
          <button className={`zl-chip ${st.flashShuffle ? 'is-active' : ''}`} aria-pressed={st.flashShuffle} onClick={() => { setHafal({ flashShuffle: !st.flashShuffle }); restartCards(d, query, mode); }} title="Mulai ulang dengan urutan lain"><Shuffle size={14} />{st.flashShuffle ? 'Acak' : 'Urutan buku'}</button>
          <button className={`zl-btn zl-btn--ghost zl-btn--sm zl-hf-star ${isStarred(w.id) ? 'is-on' : ''}`} onClick={() => toggleStar(w.id)} aria-pressed={isStarred(w.id)}><Star size={16} weight={isStarred(w.id) ? 'fill' : 'regular'} />{isStarred(w.id) ? 'Berbintang' : 'Bintangi'}</button>
        </span>
      </div>
      <div className="zl-hf-cardseg"><Seg label="Arah kartu" value={st.cardDir} onChange={(v) => { setHafal({ cardDir: v }); onDir(); }} options={[{ value: 'kata', label: 'Hanzi → arti & bunyi' }, { value: 'arti', label: 'Arti & bunyi → hanzi' }, { value: 'audio', label: 'Suara → hanzi' }]} /></div>
    </div>
  );
}

function CardFace({ w, flipped, badge }: { w: Word; flipped: boolean; badge?: string }) {
  const st = useHafal();
  const c = content();
  if (!flipped) {
    const front = st.cardDir === 'arti' ? <><Py {...wordPy(w)} className="display-m" /><span className="title-l">{w.arti}</span></>
      : st.cardDir === 'audio' ? <button className="zl-playbig" onClick={(e) => { e.stopPropagation(); speak(w.f[0]); }} aria-label="Putar lagi"><Play size={36} weight="fill" /></button>
        : <Hz t={w.f[0]} s={w.fs[0]} className="zl-flash__zh" />;
    return <div className="zl-flash__face">{front}{badge && <span className="zl-badge zl-badge--pencil">{badge}</span>}<span className="body-s zl-faint">Ketuk untuk membalik</span></div>;
  }
  const ex = c.sentences.find(s => s.tokens.some(t => t.w === w.id && !t.mo));
  const alike = lookalikes(w, 2).filter(x => [...x.f[0]].some(ch => w.f[0].includes(ch)) || c.phonetics.confusables.some(g => [...w.f[0]].some(ch => g.chars.includes(ch)) && [...x.f[0]].some(ch => g.chars.includes(ch))));
  return (
    <div className="zl-flash__face">
      <Hz t={w.f.join(' / ')} s={w.fs.join(' / ')} className="zl-flash__zh" />
      <span className="zl-row-flex zl-gap-2"><Py {...wordPy(w)} className="title-l" /><AudioBtn text={w.f[0]} /></span>
      <span className="title-m">{w.arti}</span>
      {ex && <span className="body-s zl-muted"><Hz t={ex.zh} s={ex.zhs} /> — {ex.tr}</span>}
      {alike.length > 0 && <span className="body-s zl-faint">Jangan tertukar: {alike.map(a => <span key={a.id} className="zl-hf-alike"><Hz t={a.f[0]} /> {a.arti}</span>)}</span>}
    </div>
  );
}

function FlashReview({ d, words, query }: { d: Deck; words: Word[]; query: URLSearchParams }) {
  const st = useHafal();
  const byId = useMemo(() => new Map(words.map(w => [w.id, w])), [words]);
  const [rv, setRv] = useState<CardReview>(() => newCardReview(words.map(w => w.id), st.flashShuffle));
  const [flipped, setFlipped] = useState(false);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const startPt = useRef<{ x: number; y: number } | null>(null);
  const saved = useRef(false);
  const t = cardTally(rv);
  const w = byId.get(rv.order[rv.i]);
  const exit = () => { stopSpeech(); go(`/hafal/${d.id}`); };
  const filtered = !!query.get('ids');

  useEffect(() => { if (w && !flipped && st.cardDir === 'audio') speak(w.f[0]); }, [rv.i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!t.finished || saved.current) return;
    saved.current = true;
    if (t.belum.length) noteWrong(d.id, t.belum, rv.order.filter(id => rv.marks[id] === 'hafal'));
    if (!filtered) setBab(d.id, { flash: { known: t.hafal, total: rv.order.length, at: Date.now() } });
  }, [t.finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const mark = async (m: Mark) => {
    if (!w || !flipped) return;
    if (m === 'belum' && progress().words.has(w.id)) await recordLookup(w.id);
    setRv(x => markCard(x, m));
    setFlipped(false); setDrag({ x: 0, y: 0 });
  };
  const back = () => { setRv(undoCard); setFlipped(false); setDrag({ x: 0, y: 0 }); };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!flipped && w) { setFlipped(true); speak(w.f[0]); } }
      if (e.key === '1' || e.key === 'ArrowLeft') mark('belum');
      if (e.key === '2' || e.key === '3' || e.key === 'ArrowRight') mark('hafal');
      if (e.key === 'Backspace' || e.key === 'z') back();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  if (t.finished) {
    const belum = t.belum.map(id => byId.get(id)!).filter(Boolean);
    const total = rv.order.length;
    const share = total ? t.hafal / total : 0;
    const idsQ = belum.map(x => encodeURIComponent(x.id)).join(',');
    return (
      <div className="zl-page zl-page--narrow zl-summary">
        <p className="zl-eyebrow">{d.title} · kartu · review sekali lewat{filtered ? ' · pilihan kata' : ''}</p>
        <h1 className="display-l zl-num">{t.hafal}/{total}</h1>
        <p className="body-l">{share === 1 ? 'Semua sudah hafal. 全部記住了！' : share >= 0.8 ? `Sudah ${pct(share)} hafal — tinggal ${belum.length} kata lagi.` : `${pct(share)} sudah hafal. ${belum.length} kata masih perlu dihafalkan.`}</p>
        {belum.length > 0 && <ul className="zl-summary__lines"><li><span className="zl-eyebrow">Belum hafal · ketuk untuk bintang</span><span className="zl-hf-wordline">{belum.map(x => <StarWord key={x.id} w={x} />)}</span></li></ul>}
        <div className="zl-row-flex zl-gap-2 zl-wrap">
          {belum.length > 0 && <a className="zl-btn zl-btn--primary zl-btn--lg" autoFocus href={deckHref(d.id, 'kartu', `mode=hafal&ids=${idsQ}&r=${Date.now()}`)}>Hafalkan yang belum (diulang)<ArrowRight size={16} /></a>}
          {belum.length > 0 && <a className="zl-btn zl-btn--secondary zl-btn--lg" href={deckHref(d.id, 'kartu', `mode=review&ids=${idsQ}&r=${Date.now()}`)}>Review lagi yang belum</a>}
          {belum.length > 0 && <a className="zl-btn zl-btn--secondary zl-btn--lg" href={deckHref(d.id, 'kuis', `ids=${idsQ}`)}>Kuis yang belum</a>}
          <a className={`zl-btn zl-btn--${belum.length ? 'ghost' : 'primary'} zl-btn--lg`} href={deckHref(d.id, 'kartu', `mode=review&r=${Date.now()}`)}>Review semua lagi{st.flashShuffle ? ' (acak)' : ''}</a>
          <a className="zl-btn zl-btn--ghost zl-btn--lg" href={deckHref(d.id)}>Kembali ke dek</a>
        </div>
      </div>
    );
  }
  if (!w) return null;
  const onUp = () => {
    const { x, y } = drag;
    startPt.current = null;
    if (flipped && x > 90) return mark('hafal');
    if (flipped && x < -90) return mark('belum');
    setDrag({ x: 0, y: 0 });
    if (Math.abs(x) < 8 && Math.abs(y) < 8 && !flipped) { setFlipped(true); speak(w.f[0]); }
  };
  return (
    <div className="zl-session">
      <Bar title={`${d.title} · kartu · review`} left={<span className="zl-row-flex zl-gap-2"><span>{rv.i + 1} / {rv.order.length}</span><span className="zl-hf-tally"><Check size={12} weight="bold" />{t.hafal}</span><span className="zl-hf-tally is-bad">✕ {t.belum.length}</span></span>} onExit={exit} />
      <div className="zl-progress zl-session__progress"><span style={{ width: `${(rv.i / rv.order.length) * 100}%` }} /></div>
      <CardControls d={d} w={w} query={query} onDir={() => setFlipped(false)} />
      <div
        className={`zl-flash zl-hf-flash ${flipped ? 'is-flipped' : ''}`}
        style={{ translate: `${drag.x}px 0px`, rotate: `${drag.x / 30}deg` }}
        onPointerDown={(e) => { startPt.current = { x: e.clientX, y: e.clientY }; }}
        onPointerMove={(e) => { if (startPt.current && flipped) setDrag({ x: e.clientX - startPt.current.x, y: e.clientY - startPt.current.y }); }}
        onPointerUp={onUp}
        role="button" tabIndex={0} aria-label={flipped ? 'Kartu terbuka' : 'Ketuk atau tekan Spasi untuk membalik'}
      >
        <CardFace w={w} flipped={flipped} />
      </div>
      <div className="zl-hf-rate zl-hf-rate--two">
        <button className="zl-btn zl-btn--secondary zl-btn--xl" disabled={!flipped} onClick={() => mark('belum')}><span className="zl-kbd">←</span>Belum hafal</button>
        <button className="zl-btn zl-btn--primary zl-btn--xl" disabled={!flipped} onClick={() => mark('hafal')}><span className="zl-kbd">→</span>Sudah hafal</button>
      </div>
      <div className="zl-row-flex zl-gap-2" style={{ justifyContent: 'center' }}>
        <button className="zl-btn zl-btn--ghost zl-btn--sm" disabled={rv.i === 0} onClick={back}><ArrowCounterClockwise size={14} />Kartu sebelumnya</button>
      </div>
      <p className="body-s zl-faint" style={{ textAlign: 'center' }}>Setiap kartu muncul sekali saja. Geser kanan = sudah hafal, kiri = belum. Untuk menghafal dengan pengulangan, pilih mode Hafal.</p>
    </div>
  );
}

// ================================================================ Cocokkan
type Tile = { id: string; wid: string; side: 'zh' | 'id'; label: string };

function pickSix(words: Word[]): Word[] {
  const out: Word[] = [];
  for (const w of shuffleWith(words)) {
    if (out.length >= 6) break;
    if (!out.some(o => o.arti === w.arti || o.f[0] === w.f[0])) out.push(w);
  }
  return out;
}

function MatchRun({ d, words }: { d: Deck; words: Word[] }) {
  const [round, setRound] = useState(0);
  const [side, setSide] = useState<'arti' | 'pinyin' | 'baca'>(() => (getOpts().show === 'baca' ? 'baca' : 'arti'));
  const six = useMemo(() => pickSix(words.length >= 4 ? words : [...words, ...lookalikes(words[0], 5)]), [round]); // eslint-disable-line react-hooks/exhaustive-deps
  const tiles = useMemo<Tile[]>(() => shuffleWith(six.flatMap(w => [
    { id: `z:${w.id}`, wid: w.id, side: 'zh' as const, label: w.f[0] },
    { id: `i:${w.id}`, wid: w.id, side: 'id' as const, label: side === 'arti' ? w.arti : side === 'pinyin' ? w.ps[0].join('') : answerLabel(w, 'baca') },
  ])), [six, side]);
  const [sel, setSel] = useState<Tile | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [bad, setBad] = useState<string[]>([]);
  const [penalty, setPenalty] = useState(0);
  const [t0, setT0] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [final, setFinal] = useState<{ ms: number; best: boolean } | null>(null);
  const misses = useRef<string[]>([]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, []);
  const elapsed = t0 ? (final ? final.ms : now - t0 + penalty) : 0;

  const tap = (t: Tile) => {
    if (gone.has(t.wid) || final) return;
    if (!t0) setT0(Date.now());
    if (t.side === 'zh') speak(t.label);
    if (!sel || sel.side === t.side) { setSel(t); return; }
    if (sel.wid === t.wid) {
      const g = new Set(gone); g.add(t.wid); setGone(g); setSel(null);
      if (g.size === six.length) {
        const ms = Date.now() - (t0 ?? Date.now()) + penalty;
        const best = setRecord(d.id, 'match', ms);
        if (misses.current.length) noteWrong(d.id, [...new Set(misses.current)]);
        setFinal({ ms, best });
      }
    } else {
      setBad([sel.id, t.id]); setPenalty(p => p + 2000); misses.current.push(sel.wid, t.wid);
      setTimeout(() => setBad([]), 400); setSel(null);
    }
  };
  const restart = () => { setRound(r => r + 1); setGone(new Set()); setSel(null); setPenalty(0); setT0(null); setFinal(null); misses.current = []; };
  const rec = hafal().records[d.id]?.match;
  return (
    <div className="zl-session">
      <Bar title={`${d.title} · cocokkan`} left={<span className="zl-row-flex zl-gap-1"><Timer size={14} />{(elapsed / 1000).toFixed(1)} dtk</span>} onExit={() => go(`/hafal/${d.id}`)} />
      <div className="zl-row-flex zl-gap-2 zl-wrap" style={{ justifyContent: 'space-between' }}>
        <Seg label="Pasangan" value={side} onChange={(v) => { setSide(v); restart(); }} options={[{ value: 'baca', label: 'Kata ↔ baca + arti' }, { value: 'arti', label: 'Kata ↔ arti' }, { value: 'pinyin', label: 'Kata ↔ pinyin' }]} />
        <span className="body-s zl-muted zl-num">{rec !== undefined ? `Rekor ${(rec / 1000).toFixed(1)} dtk` : 'Belum ada rekor'} · salah +2 dtk</span>
      </div>
      {final ? (
        <div className="zl-summary zl-stack zl-gap-4" style={{ alignItems: 'flex-start' }}>
          <h1 className="display-l zl-num">{(final.ms / 1000).toFixed(1)} dtk</h1>
          <p className="body-l">{final.best ? 'Rekor baru untuk dek ini!' : `Rekormu ${((rec ?? final.ms) / 1000).toFixed(1)} dtk.`}{misses.current.length ? ` ${new Set(misses.current).size / 2 >= 1 ? 'Ada pasangan yang tertukar.' : ''}` : ' Tanpa salah.'}</p>
          <div className="zl-row-flex zl-gap-2 zl-wrap"><button className="zl-btn zl-btn--primary zl-btn--lg" autoFocus onClick={restart}>Main lagi<ArrowRight size={16} /></button><a className="zl-btn zl-btn--ghost zl-btn--lg" href={deckHref(d.id)}>Kembali ke dek</a></div>
        </div>
      ) : (
        <div className="zl-hf-match">
          {tiles.map(t => (
            <button key={t.id} className={`zl-hf-tile ${t.side === 'zh' ? 'is-zh' : side === 'pinyin' ? 'is-py' : ''} ${sel?.id === t.id ? 'is-sel' : ''} ${gone.has(t.wid) ? 'is-gone' : ''} ${bad.includes(t.id) ? 'is-bad' : ''}`} disabled={gone.has(t.wid)} onClick={() => tap(t)}>
              {t.side === 'zh' ? <Hz t={t.label} /> : <span className="zl-hf-tile__label">{readingLabel(t.label)}</span>}
            </button>
          ))}
        </div>
      )}
      {!t0 && !final && <p className="body-s zl-faint" style={{ textAlign: 'center' }}>Waktu mulai saat kamu mengetuk kotak pertama.</p>}
    </div>
  );
}

// ================================================================ Sprint
function SprintRun({ d, words }: { d: Deck; words: Word[] }) {
  const LIMIT = 60_000;
  const [started, setStarted] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [score, setScore] = useState(0);
  const [streakBad, setStreakBad] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [over, setOver] = useState<{ best: boolean; reason: 'time' | 'miss' } | null>(null);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const bag = useRef<Word[]>([]);
  const [side, setSide] = useState<'arti' | 'baca'>(() => (getOpts().focus === 'bunyi' ? 'baca' : 'arti'));
  const sideRef = useRef(side);
  sideRef.current = side;
  const nextQ = () => {
    if (!bag.current.length) bag.current = shuffleWith(words);
    const w = bag.current.pop()!;
    if (sideRef.current === 'baca') {
      const tones = getOpts().tones;
      const right = tones ? w.ps[0].join('') : plainPy(w);
      const wrong = tones ? pinyinOptions(w).find(o => o !== right) : soundAlikes(w, 3).map(plainPy).find(o => o !== right);
      return { w, opts: shuffleWith([right, wrong ?? '—']), right };
    }
    const other = lookalikes(w, 1)[0];
    return { w, opts: shuffleWith([answerLabel(w), other ? answerLabel(other) : '—']), right: answerLabel(w) };
  };
  const [q, setQ] = useState(nextQ);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, []);
  const left = started ? Math.max(0, LIMIT - (now - started)) : LIMIT;
  const end = (reason: 'time' | 'miss', finalScore = score, finalWrong = wrong) => {
    if (over) return;
    const best = setRecord(d.id, 'sprint', finalScore);
    if (finalWrong.length) noteWrong(d.id, finalWrong);
    finalWrong.forEach(id => logError(sideRef.current === 'baca' ? 'homofon' : 'arti', id, 'sprint'));
    setOver({ best, reason });
  };
  useEffect(() => { if (started && left <= 0 && !over) end('time'); }); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (k: number) => {
    if (over) return;
    if (!started) setStarted(Date.now());
    const ok = q.opts[k] === q.right;
    setFlash(ok ? 'ok' : 'bad'); setTimeout(() => setFlash(null), 180);
    if (ok) { setScore(s => s + 1); setStreakBad(0); }
    else {
      const nw = [...new Set([...wrong, q.w.id])];
      setWrong(nw);
      const sb = streakBad + 1; setStreakBad(sb);
      if (sb >= 3) { end('miss', score, nw); return; }
    }
    setQ(nextQ());
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === '1') choose(0); if (e.key === 'ArrowRight' || e.key === '2') choose(1); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
  const rec = hafal().records[d.id]?.sprint;
  if (over) {
    const ws = wrong.map(id => content().wordById.get(id)!).filter(Boolean);
    return (
      <div className="zl-page zl-page--narrow zl-summary">
        <p className="zl-eyebrow">{d.title} · sprint · {over.reason === 'time' ? 'waktu habis' : '3 salah berturut-turut'}</p>
        <h1 className="display-l zl-num">{score}</h1>
        <p className="body-l">{over.best ? 'Rekor baru!' : `Rekormu ${rec ?? score}.`}</p>
        {ws.length > 0 && <ul className="zl-summary__lines"><li><span className="zl-eyebrow">Salah</span><span className="zl-hf-wordline">{ws.map(w => <StarWord key={w.id} w={w} />)}</span></li></ul>}
        <div className="zl-row-flex zl-gap-2 zl-wrap">
          <a className="zl-btn zl-btn--primary zl-btn--lg" href={deckHref(d.id, 'sprint', `r=${Date.now()}`)} autoFocus>Sprint lagi<ArrowRight size={16} /></a>
          {ws.length > 0 && <a className="zl-btn zl-btn--secondary zl-btn--lg" href={deckHref(d.id, 'kuis', `ids=${ws.map(w => encodeURIComponent(w.id)).join(',')}`)}>Kuis yang salah</a>}
          <a className="zl-btn zl-btn--ghost zl-btn--lg" href={deckHref(d.id)}>Kembali ke dek</a>
        </div>
      </div>
    );
  }
  return (
    <div className="zl-session">
      <Bar title={`${d.title} · sprint`} left={<span className="zl-row-flex zl-gap-1"><Timer size={14} />{Math.ceil(left / 1000)} dtk</span>} onExit={() => go(`/hafal/${d.id}`)} />
      <div className="zl-hf-timebar"><span style={{ width: `${(left / LIMIT) * 100}%` }} /></div>
      {!started && <Seg label="Jawaban sprint" value={side} onChange={(v) => { setSide(v); sideRef.current = v; setQ(nextQ()); }} options={[{ value: 'arti', label: getOpts().show === 'baca' ? 'Pilih cara baca + arti' : 'Pilih arti' }, { value: 'baca', label: 'Pilih cara baca saja' }]} />}
      <div className="zl-row-flex zl-gap-3" style={{ justifyContent: 'space-between' }}>
        <span className="title-m zl-num">Skor {score}</span>
        <span className="body-s zl-muted zl-num">{rec !== undefined ? `Rekor ${rec}` : 'Belum ada rekor'} · {streakBad > 0 ? `${streakBad}/3 salah beruntun` : 'jawab secepat mungkin'}</span>
      </div>
      <div className={`zl-hf-sprint ${flash ? 'is-' + flash : ''}`}><Hz t={q.w.f[0]} s={q.w.fs[0]} className="zl-flash__zh" /></div>
      <div className="zl-hf-sprint__opts">
        {q.opts.map((o, k) => <button key={k} className={`zl-btn zl-btn--secondary zl-btn--xl ${side === 'baca' ? 'zl-py' : ''}`} onClick={() => choose(k)}><span className="zl-kbd">{k === 0 ? '←' : '→'}</span><span className="zl-hf-sprint__label">{readingLabel(o)}</span></button>)}
      </div>
      {!started && <p className="body-s zl-faint" style={{ textAlign: 'center' }}>Waktu 60 detik mulai saat jawaban pertama. Tiga salah berturut-turut mengakhiri sprint.</p>}
    </div>
  );
}


// ================================================================ options
const SIZE_OPTS = [5, 10, 15, 20].map(v => ({ value: v as 5 | 10 | 15 | 20, label: String(v) }));

export function OptsPanel(_: { compact?: boolean }) {
  const st = useHafal();
  const o = st.opts;
  const [open, setOpen] = useState(false);
  const toggleKind = (q: QKind) => {
    const kinds = o.kinds.includes(q) ? o.kinds.filter(k => k !== q) : [...o.kinds, q];
    if (!kinds.length) { toast('Pilih minimal satu jenis soal.'); return; }
    setOpts({ kinds });
  };
  const set = useSettings();
  const active = PRESETS.find(p => presetActive(o, p.opts, p.noWriting));
  return (
    <section className="zl-panel zl-panel--pad zl-stack zl-gap-3 zl-hf-opts">
      <button className="zl-hf-opts__head" onClick={() => setOpen(x => !x)} aria-expanded={open}>
        <SlidersHorizontal size={18} /><span className="title-s">Atur cara belajar</span>
        <span className="body-s zl-muted">{ASK_SHORT[o.ask]}{o.ask === 'rinci' ? ` (${active ? active.label : 'kustom'})` : ''} · {st.size} kata/langkah · {o.focus === 'keduanya' ? 'arti + cara baca' : o.focus === 'arti' ? 'arti saja' : 'cara baca saja'} · {o.tones ? 'nada dinilai' : 'tanpa nada'}{set.noWriting ? ' · tanpa tulis' : ''} · benar {o.need}×</span>
        <span className="body-s zl-link zl-hf-opts__toggle">{open ? 'Tutup' : 'Ubah'}</span>
      </button>
      {open && (
        <>
          <div className="zl-hf-presets">
            {PRESETS.map(p => (
              <button key={p.id} className={`zl-hf-preset ${presetActive(o, p.opts, p.noWriting) ? 'is-active' : ''}`} aria-pressed={presetActive(o, p.opts, p.noWriting)} onClick={() => { applyPreset(p); toast(`Paket ${p.label} dipakai.`); }}>
                <span className="title-s">{p.label}</span><span className="body-s zl-muted">{p.what}</span>
              </button>
            ))}
          </div>
          <div className="zl-hf-optgrid">
            <Opt label="Nada"><Seg label="Nada" value={o.tones ? 'on' : 'off'} onChange={(v) => setOpts({ tones: v === 'on' })} options={[{ value: 'on', label: 'Dinilai' }, { value: 'off', label: 'Diabaikan' }]} /></Opt>
            <Opt label="Yang diuji"><Seg label="Yang diuji" value={o.focus} onChange={(v) => setOpts({ focus: v })} options={[{ value: 'keduanya', label: 'Arti + cara baca' }, { value: 'arti', label: 'Arti' }, { value: 'bunyi', label: 'Cara baca' }]} /></Opt>
            <Opt label="Pilihan arti ditulis"><Seg label="Pilihan arti ditulis" value={o.show} onChange={(v) => setOpts({ show: v })} options={[{ value: 'baca', label: 'Cara baca + arti' }, { value: 'arti', label: 'Arti saja' }]} /></Opt>
            <Opt label="Menjawab"><Seg label="Menjawab" value={set.noWriting ? 'pilih' : 'ketik'} onChange={(v) => setSettings({ noWriting: v === 'pilih' })} options={[{ value: 'ketik', label: 'Pilih & ketik' }, { value: 'pilih', label: 'Pilih saja (tanpa tulis)' }]} /></Opt>
            <Opt label="Benar berapa kali"><Seg label="Benar berapa kali" value={o.need} onChange={(v) => setOpts({ need: v })} options={[{ value: 1, label: '1×' }, { value: 2, label: '2×' }]} /></Opt>
            <Opt label="Kata per langkah"><Seg label="Kata per langkah" value={st.size} onChange={(v) => setHafal({ size: v })} options={SIZE_OPTS} /></Opt>
            <Opt label="Kenalan kata"><Seg label="Kenalan kata" value={o.intro} onChange={(v) => setOpts({ intro: v })} options={[{ value: 'selalu', label: 'Selalu' }, { value: 'baru', label: 'Kata baru' }, { value: 'lewati', label: 'Lewati' }]} /></Opt>
            <Opt label="Cara tulis di kenalan"><Seg label="Cara tulis" value={o.strokes ? 'on' : 'off'} onChange={(v) => setOpts({ strokes: v === 'on' })} options={[{ value: 'on', label: 'Tampil' }, { value: 'off', label: 'Sembunyi' }]} /></Opt>
            <Opt label="Ulang acak antarlangkah"><Seg label="Ulang acak" value={o.review ? o.reviewN : 0} onChange={(v) => setOpts(v === 0 ? { review: false } : { review: true, reviewN: v as 5 | 10 | 15 })} options={[{ value: 0, label: 'Tidak' }, { value: 5, label: '5' }, { value: 10, label: '10' }, { value: 15, label: '15' }]} /></Opt>
            <Opt label="Tes gabungan tiap"><Seg label="Tes gabungan tiap" value={o.checkEvery} onChange={(v) => setOpts({ checkEvery: v })} options={[{ value: 0, label: 'Tidak' }, { value: 2, label: '2 langkah' }, { value: 3, label: '3 langkah' }, { value: 4, label: '4 langkah' }]} /></Opt>
            <Opt label="Urutan kata"><Seg label="Urutan kata" value={o.order} onChange={(v) => { setOpts({ order: v }); toast(v === 'acak' ? 'Kata diacak (urutan acaknya tetap sama setiap kali).' : 'Kata mengikuti urutan buku.'); }} options={[{ value: 'buku', label: 'Urutan buku' }, { value: 'acak', label: 'Acak' }]} /></Opt>
          </div>
          <div className="zl-stack zl-gap-2">
            <span className="body-s zl-muted">Jenis soal</span>
            <div className="zl-row-flex zl-gap-1 zl-wrap">
              {ALL_Q.map(q => {
                const off = (o.focus !== 'keduanya' && Q_FOCUS[q] !== o.focus) || (set.noWriting && TYPED_Q.includes(q));
                return <button key={q} className={`zl-chip ${o.kinds.includes(q) && !off ? 'is-active' : ''}`} aria-pressed={o.kinds.includes(q) && !off} disabled={off} title={off ? (set.noWriting && TYPED_Q.includes(q) ? 'Soal ketik mati saat tanpa tulis' : `Tidak dipakai saat yang diuji hanya ${o.focus === 'arti' ? 'arti' : 'cara baca'}`) : undefined} onClick={() => toggleKind(q)}>{o.kinds.includes(q) && !off && <Check size={12} weight="bold" />}{Q_LABEL[q]}</button>;
              })}
            </div>
          </div>
          <p className="body-s zl-faint">Berlaku untuk Hafal Bertahap, kuis, dan ujian. Saat belajar ada tombol Lewati, Sudah tahu, Lewati kenalan, dan Lewati ulang acak.{st.opts.order === 'acak' ? ' Mengubah urutan menggeser isi langkah; progres tetap dihitung per jumlah kata.' : ''}</p>
        </>
      )}
    </section>
  );
}

function Opt({ label, children }: { label: string; children: ReactNode }) {
  return <div className="zl-hf-opt"><span className="body-s zl-muted">{label}</span>{children}</div>;
}

// ================================================================ question direction (Quizlet-style)
const ASK_ORDER: Ask[] = ['campur', 'hanzi', 'def', 'rinci'];

/** Switch between "hanzi → arti & bunyi", "arti & bunyi → hanzi", both, or the detailed settings. Usable mid-quiz. */
function AskToggle({ large, onChange }: { large?: boolean; onChange?: () => void }) {
  const st = useHafal();
  return (
    <div className={`zl-hf-ask ${large ? 'is-large' : ''}`}>
      <span className="body-s zl-muted">Arah soal</span>
      <Seg label="Arah soal" value={st.opts.ask} onChange={(v) => { setOpts({ ask: v }); onChange?.(); }} options={ASK_ORDER.map(a => ({ value: a, label: large ? ASK_LABEL[a] : ASK_SHORT[a] }))} />
      {large && <span className="body-s zl-faint">{st.opts.ask === 'campur' ? 'Kenali dulu (hanzi → arti & bunyi), lalu ingat (arti & bunyi → hanzi).' : st.opts.ask === 'rinci' ? 'Memakai jenis soal di “Atur cara belajar”.' : 'Semua soal satu arah.'}</span>}
    </div>
  );
}

// ================================================================ test any steps
function StepPicker({ d }: { d: Deck }) {
  const st = getSteps(d);
  const cur = stepIndex(st.map(x => x.length), babState(d.id).learned);
  const [sel, setSel] = useState<number[]>(() => (cur > 0 ? Array.from({ length: Math.min(cur, 3) }, (_, i) => cur - Math.min(cur, 3) + i) : []));
  const n = sel.reduce((a, i) => a + (st[i]?.length ?? 0), 0);
  const toggle = (i: number) => setSel(x => (x.includes(i) ? x.filter(y => y !== i) : [...x, i]));
  return (
    <section className="zl-panel zl-panel--pad zl-stack zl-gap-3">
      <div className="zl-section-title" style={{ margin: 0 }}><h2>Tes beberapa langkah</h2><span className="body-s zl-faint">pilih langkah yang mau dites bersama</span></div>
      <div className="zl-row-flex zl-gap-1 zl-wrap">
        {st.map((ws, i) => <button key={i} className={`zl-chip ${sel.includes(i) ? 'is-active' : ''}`} aria-pressed={sel.includes(i)} onClick={() => toggle(i)} title={ws.map(w => w.f[0]).join('・')}>{sel.includes(i) && <Check size={12} weight="bold" />}Langkah {i + 1}{i < cur ? '' : ' (belum)'}</button>)}
      </div>
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => setSel(Array.from({ length: cur }, (_, i) => i))} disabled={!cur}>Semua yang sudah</button>
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => setSel([])} disabled={!sel.length}>Kosongkan</button>
        <a className={`zl-btn zl-btn--primary ${sel.length ? '' : 'is-disabled'}`} aria-disabled={!sel.length} href={sel.length ? deckHref(d.id, 'ujian', `steps=${stepsKey(sel)}`) : undefined}>Tes {n} kata<ArrowRight size={16} /></a>
      </div>
    </section>
  );
}

// ================================================================ grouping: per bab / per jenis kata / per tema
function GroupBar() {
  const st = useHafal();
  const c = content();
  return (
    <section className="zl-hf-groupbar">
      <div className="zl-hf-ask is-large">
        <span className="body-s zl-muted">Kelompokkan</span>
        <Seg label="Kelompokkan" value={st.group} onChange={(v) => setHafal({ group: v })} options={[{ value: 'bab', label: 'Per bab' }, { value: 'jenis', label: 'Per jenis kata' }, { value: 'tema', label: 'Per tema' }, { value: 'mirip', label: 'Mirip & sekeluarga' }]} />
      </div>
      {st.group === 'mirip' && (
        <div className="zl-hf-ask is-large">
          <span className="body-s zl-muted">Jenis</span>
          <Seg label="Jenis kelompok mirip" value={st.mirip} onChange={(v) => setHafal({ mirip: v })} options={[{ value: 'bentuk', label: 'Hanzi mirip bentuk' }, { value: 'hanzi', label: 'Satu hanzi sama' }, { value: 'radikal', label: 'Satu radikal' }, { value: 'bunyi', label: 'Bunyi mirip' }]} />
          <span className="body-s zl-faint">{{ bentuk: 'Hanzi yang sering tertukar karena bentuknya mirip, seperti 買/賣 atau 午/牛.', hanzi: 'Kata-kata yang memakai hanzi yang sama, misalnya 球, 網球, 籃球, 足球.', radikal: 'Hanzi dengan radikal (komponen) yang sama, misalnya 女 di 她, 媽, 姐, 好.', bunyi: 'Kata yang bunyinya sama atau hanya beda nada, misalnya 買 mǎi / 賣 mài.' }[st.mirip]}</span>
        </div>
      )}
      {st.group !== 'bab' && (
        <div className="zl-hf-ask is-large">
          <span className="body-s zl-muted">Cakupan</span>
          <div className="zl-row-flex zl-gap-1 zl-wrap">
            <button className={`zl-chip ${st.scope === null ? 'is-active' : ''}`} aria-pressed={st.scope === null} onClick={() => setHafal({ scope: null })}>Semua bab</button>
            {c.book.lessons.filter(l => l.n >= 1 && l.n < c.book.lessons.length - 1).map(l => <button key={l.n} className={`zl-chip ${st.scope === l.n ? 'is-active' : ''}`} aria-pressed={st.scope === l.n} onClick={() => setHafal({ scope: l.n })}>Bab 0–{l.n}</button>)}
          </div>
          <span className="body-s zl-faint">{st.group === 'mirip' ? 'Kelompok dengan kurang dari 2 kata dalam cakupan ini disembunyikan.' : st.group === 'jenis' ? 'Kata dikelompokkan menurut jenis kata di buku (V, Vs, N, M, …).' : 'Kata dikelompokkan menurut tema; satu kata bisa ada di beberapa tema.'} Setiap kelompok tetap dibagi {st.size} kata per langkah, dengan progres sendiri.</span>
        </div>
      )}
    </section>
  );
}
