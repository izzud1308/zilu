import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Backspace, Check, SpeakerHigh, X, Eye, Lightbulb } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { EX_LABEL, type Exercise } from '../lib/exercises';
import type { SessionItem } from '../lib/session';
import { comparePinyin, markSyl } from '../lib/pinyin';
import { diffChars, gradeHanzi, gradeMeaning, gradeTranslation, normHanzi } from '../lib/grade';
import { speak } from '../lib/speech';
import { useSettings } from '../lib/settings';
import { Rating } from '../lib/srs';
import type { ErrorKind, Tok } from '../lib/types';
import { AudioBtn, Hz, Py, Ruby, wordPy, useZh } from './ui';
import { StrokeQuiz, StrokeAnim } from './Stroke';
import { checkQuestion, OrderInput } from '../screens/Reader';

export type ExResult = {
  correct: boolean;
  rating: 1 | 2 | 3 | 4;
  toneOk?: boolean;
  errorKind?: ErrorKind;
  overridden?: boolean;
};

type Feedback = {
  result: ExResult;
  yours?: ReactNode;
  answer: ReactNode;
  audio?: string;
  explain?: ReactNode;
  links?: { href: string; label: string }[];
};

const isHan = (s: string) => /[\u3400-\u9fff]/.test(s);
/** Kinds with typed answers, where "Aku sebenarnya benar" (typo override) makes sense. */
const TYPED = new Set(['meaning-type', 'hanzi-type', 'pinyin-type', 'classifier', 'dictation', 'fill', 'correct', 'transform', 'translate-zh', 'translate-id']);

/** One exercise screen: prompt, answer area, then a feedback panel. Calls onNext with the final result. */
export function ExerciseView({ item, onNext, overridesLeft }: { item: SessionItem; onNext: (r: ExResult | null) => void; overridesLeft: number }) {
  const [fb, setFb] = useState<Feedback | null>(null);
  const started = useRef(Date.now());
  useEffect(() => { setFb(null); started.current = Date.now(); }, [item.key]);

  if (item.kind === 'intro') return <Intro item={item} onNext={() => onNext(null)} />;
  const ex = item as Exercise;
  const finish = (f: Feedback) => {
    // fast correct answers on recognition count as Easy
    const ms = Date.now() - started.current;
    if (f.result.correct && f.result.rating === Rating.Good && ms < 3500 && ['meaning-choice', 'listen-choice', 'homophone'].includes(ex.kind)) f.result.rating = Rating.Easy;
    setFb(f);
  };
  return (
    <div className={`zl-ex ${fb ? (fb.result.correct ? 'is-ok' : 'is-bad') : ''}`}>
      <p className="zl-ex__kind zl-eyebrow">{ex.prompt === 'def' ? 'Arti & bunyi → hanzi' : ex.kind === 'meaning-choice' && typeof ex.answer === 'string' && ex.answer.includes(' — ') ? 'Hanzi → arti & bunyi' : ex.lenientTone && ex.kind === 'pinyin-type' ? 'Hanzi → pinyin (tanpa nada)' : ex.lenientTone && ex.kind === 'pinyin-choice' ? 'Hanzi → cara baca' : EX_LABEL[ex.kind]}{ex.word && ex.word.lesson !== 'W' ? ` · Bab ${ex.word.lesson}` : ex.grammar ? ` · Bab ${ex.grammar.lesson}` : ''}</p>
      <Body ex={ex} done={!!fb} finish={finish} />
      {fb && <FeedbackPanel fb={fb} overridesLeft={TYPED.has(ex.kind) ? overridesLeft : 0} onNext={(override) => onNext(override ? { ...fb.result, correct: true, rating: Rating.Good, overridden: true, errorKind: undefined } : fb.result)} />}
    </div>
  );
}

function FeedbackPanel({ fb, onNext, overridesLeft }: { fb: Feedback; onNext: (override: boolean) => void; overridesLeft: number }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { btn.current?.focus(); if (fb.audio) speak(fb.audio); }, [fb]);
  const ok = fb.result.correct;
  return (
    <div className={`zl-feedback ${ok ? 'is-ok' : 'is-bad'}`} role="status">
      <div className="zl-feedback__inner">
        <p className="zl-feedback__verdict">{ok ? <><Check size={18} weight="bold" />{fb.result.rating === Rating.Hard ? 'Hampir benar' : 'Benar'}</> : <><X size={18} weight="bold" />Belum tepat</>}</p>
        {fb.yours && !ok && <div className="zl-feedback__row"><span className="zl-eyebrow">Jawabanmu</span><div>{fb.yours}</div></div>}
        <div className="zl-feedback__row"><span className="zl-eyebrow">{ok ? 'Jawaban' : 'Jawaban benar'}</span><div className="zl-row-flex zl-gap-2 zl-wrap">{fb.answer}{fb.audio && <AudioBtn text={fb.audio} />}</div></div>
        {fb.explain && <p className="body-s zl-feedback__explain">{fb.explain}</p>}
        <div className="zl-row-flex zl-gap-2 zl-wrap">
          <button ref={btn} className="zl-btn zl-btn--primary zl-btn--lg" onClick={() => onNext(false)}>Lanjut<ArrowRight size={16} /></button>
          {!ok && overridesLeft > 0 && <button className="zl-btn zl-btn--ghost" onClick={() => onNext(true)} title={`Sisa ${overridesLeft} kali di sesi ini`}>Aku sebenarnya benar (salah ketik)</button>}
          {fb.links?.map(l => <a key={l.href} className="zl-btn zl-btn--ghost zl-btn--sm" href={l.href} target="_blank" rel="noreferrer">{l.label}</a>)}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- intro card
function Intro({ item, onNext }: { item: Extract<SessionItem, { kind: 'intro' }>; onNext: () => void }) {
  const w = item.word;
  const c = content();
  const ex = c.sentences.find(s => s.lesson <= (w.lesson as number) && s.tokens.some(t => t.w === w.id && !t.mo));
  useEffect(() => { speak(w.f[0]); }, [w]);
  const chars = [...w.f[0]];
  return (
    <div className="zl-ex">
      <p className="zl-eyebrow">Kata baru · Bab {w.lesson}</p>
      <div className="zl-intro">
        <Hz t={w.f.join(' / ')} s={w.fs.join(' / ')} className="zl-ex__hanzi" />
        <span className="zl-row-flex zl-gap-2"><Py {...wordPy(w)} className="title-l" /><AudioBtn text={w.f[0]} size="md" /></span>
        <p className="title-m">{w.arti}</p>
        {w.m && <p className="body zl-muted">Kata satuan: {w.m.map(m => <Hz key={m} t={`一${m}${w.f[0]}`} className="zl-zh" />)}</p>}
        {w.note && <p className="body-s zl-faint">{w.note}</p>}
        {ex && (
          <div className="zl-intro__ex">
            <p className="zl-zh zl-intro__sentence">{ex.tokens.map((t, i) => t.p ? <span key={i}>{t.t}</span> : <Ruby key={i} tok={t} pinyin className={t.w === w.id ? 'zl-intro__target' : ''} />)}<AudioBtn text={ex.zh} /></p>
            <p className="body-s zl-muted">{ex.tr}</p>
          </div>
        )}
        <div className="zl-row-flex zl-gap-4 zl-wrap" style={{ justifyContent: 'center' }}>
          {!item.noStrokes && chars.filter(ch => c.chars[ch]?.stroke).slice(0, 3).map(ch => <StrokeAnim key={ch} ch={ch} size={120} />)}
        </div>
      </div>
      <button className="zl-btn zl-btn--primary zl-btn--lg zl-ex__submit" autoFocus onClick={onNext}>Mengerti, lanjut<ArrowRight size={16} /></button>
    </div>
  );
}

// ---------------------------------------------------------------- body switch
function Body({ ex, done, finish }: { ex: Exercise; done: boolean; finish: (f: Feedback) => void }) {
  switch (ex.kind) {
    case 'meaning-choice': return <MeaningChoice ex={ex} done={done} finish={finish} />;
    case 'meaning-type': return <MeaningType ex={ex} done={done} finish={finish} />;
    case 'word-choice': return <WordChoice ex={ex} done={done} finish={finish} />;
    case 'pinyin-choice': return <PinyinChoice ex={ex} done={done} finish={finish} />;
    case 'sound-choice': return <SoundChoice ex={ex} done={done} finish={finish} />;
    case 'hanzi-tiles': case 'hanzi-type': return <HanziProduce ex={ex} done={done} finish={finish} />;
    case 'homophone': return <Homophone ex={ex} done={done} finish={finish} />;
    case 'pinyin-type': return <PinyinType ex={ex} done={done} finish={finish} />;
    case 'classifier': return <Classifier ex={ex} done={done} finish={finish} />;
    case 'stroke': return <Stroke ex={ex} done={done} finish={finish} />;
    case 'tone-tap': return <ToneTap ex={ex} done={done} finish={finish} />;
    case 'minimal-pair': return <MinimalPair ex={ex} done={done} finish={finish} />;
    case 'listen-choice': return <ListenChoice ex={ex} done={done} finish={finish} />;
    case 'dictation': return <Dictation ex={ex} done={done} finish={finish} />;
    case 'shadowing': return <Shadowing ex={ex} done={done} finish={finish} />;
    case 'reorder': case 'dialog': return <Reorder ex={ex} done={done} finish={finish} />;
    case 'fill': return <Fill ex={ex} done={done} finish={finish} />;
    case 'correct': case 'transform': return <TypeSentence ex={ex} done={done} finish={finish} />;
    case 'pattern-choice': return <PatternChoice ex={ex} done={done} finish={finish} />;
    case 'translate-zh': return <TranslateZh ex={ex} done={done} finish={finish} />;
    case 'translate-id': return <TranslateId ex={ex} done={done} finish={finish} />;
    case 'reading': case 'listening': return <ReadingEx ex={ex} done={done} finish={finish} />;
  }
}
type P = { ex: Exercise; done: boolean; finish: (f: Feedback) => void };

const R = (correct: boolean, extra: Partial<ExResult> = {}): ExResult => ({ correct, rating: correct ? Rating.Good : Rating.Again, ...extra });

function wordAnswer(ex: Exercise) {
  const w = ex.word!;
  return <><Hz t={w.f.join(' / ')} s={w.fs.join(' / ')} className="zl-fb__zh" /><Py {...wordPy(w)} /><span>— {w.arti}</span></>;
}
const wordLinks = (ex: Exercise) => ex.word ? [{ href: `#/dict/word/${encodeURIComponent(ex.word.id)}`, label: 'Kartu kata' }] : ex.grammar ? [{ href: `#/dict/grammar/${ex.grammar.id}`, label: 'Kartu pola' }] : [];

/** Choice buttons with 1–4 keyboard shortcuts. */
function Choices({ options, done, answer, picked, onPick, render }: { options: string[]; done: boolean; answer: string; picked: string | null; onPick: (o: string) => void; render?: (o: string) => ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { const n = Number(e.key); if (!done && n >= 1 && n <= options.length) onPick(options[n - 1]); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [options, done, onPick]);
  return (
    <div className="zl-choices">
      {options.map((o, i) => (
        <button key={o + i} disabled={done} className={`zl-choice ${done && o === answer ? 'is-right' : ''} ${done && o === picked && o !== answer ? 'is-wrong' : ''}`} onClick={() => onPick(o)}>
          <span className="zl-kbd">{i + 1}</span><span className="zl-choice__label">{render ? render(o) : o}</span>
        </button>
      ))}
    </div>
  );
}

/** Text input with an explicit submit button and Enter to submit. */
function Answer({ done, onSubmit, placeholder, zh, initial = '' }: { done: boolean; onSubmit: (v: string) => void; placeholder: string; zh?: boolean; initial?: string }) {
  const [v, setV] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <form className="zl-answer" onSubmit={(e) => { e.preventDefault(); if (!done && v.trim()) onSubmit(v); }}>
      <input ref={ref} className={`zl-input zl-input--big ${zh ? 'zl-input--zh' : ''}`} value={v} onChange={e => setV(e.target.value)} disabled={done} placeholder={placeholder} autoComplete="off" autoCapitalize="off" spellCheck={false} lang={zh ? 'zh-Hant' : 'id'} aria-label="Jawaban" />
      <button className="zl-btn zl-btn--primary zl-btn--lg" disabled={done || !v.trim()}>Periksa</button>
    </form>
  );
}

// ---------------------------------------------------------------- Kata
/** Options written as "pinyin — arti" show the pinyin in the pinyin style. */
export function readingLabel(o: string): ReactNode {
  const i = o.indexOf(' — ');
  if (i < 0) return o;
  return <><span className="zl-py zl-choice__py">{o.slice(0, i)}</span><span>{o.slice(i + 3)}</span></>;
}

function MeaningChoice({ ex, done, finish }: P) {
  const w = ex.word!;
  const ans = typeof ex.answer === 'string' && ex.answer ? ex.answer : w.arti;
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      <div className="zl-ex__prompt"><Hz t={w.f[0]} s={w.fs[0]} className="zl-ex__hanzi" /><AudioBtn text={w.f[0]} size="md" /></div>
      <p className="zl-ex__q">{ans.includes(' — ') ? 'Bagaimana cara bacanya, dan apa artinya?' : 'Apa artinya?'}</p>
      <Choices options={ex.options!} done={done} answer={ans} picked={picked} render={readingLabel} onPick={(o) => { setPicked(o); finish({ result: R(o === ans, o === ans ? {} : { errorKind: 'arti' }), answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex) }); }} />
    </>
  );
}

function WordChoice({ ex, done, finish }: P) {
  const w = ex.word!;
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      {ex.prompt === 'def'
        ? <div className="zl-ex__prompt zl-ex__prompt--text"><Py {...wordPy(w)} className="display-m" /><p className="title-l">{w.arti}</p></div>
        : <div className="zl-ex__prompt zl-ex__prompt--text"><p className="display-m">{w.arti}</p></div>}
      <p className="zl-ex__q">{ex.prompt === 'def' ? 'Hanzinya yang mana?' : 'Kata yang mana? Perhatikan hanzi yang mirip.'}</p>
      <Choices options={ex.options!} done={done} answer={w.f[0]} picked={picked} render={(o) => <Hz t={o} className="zl-choice__zh" />} onPick={(o) => {
        setPicked(o);
        const other = content().byForm.get(o)?.[0];
        const ok = o === w.f[0];
        finish({ result: R(ok, ok ? {} : { errorKind: hanziErrorKind(w.f[0], o) }), yours: other ? <><Hz t={o} className="zl-fb__zh" /><span>— {other.arti}</span></> : <Hz t={o} />, answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex) });
      }} />
    </>
  );
}

function PinyinChoice({ ex, done, finish }: P) {
  const w = ex.word!;
  const [picked, setPicked] = useState<string | null>(null);
  const ans = ex.answer as string;
  return (
    <>
      <div className="zl-ex__prompt"><Hz t={w.f[0]} s={w.fs[0]} className="zl-ex__hanzi" /></div>
      <p className="zl-ex__q">{ex.lenientTone ? 'Bagaimana cara bacanya?' : 'Bagaimana pinyinnya? Perhatikan nadanya.'}</p>
      <Choices options={ex.options!} done={done} answer={ans} picked={picked} render={(o) => <span className="zl-py title-m">{o}</span>} onPick={(o) => {
        setPicked(o);
        const ok = o === ans;
        const sameLetters = o.normalize('NFD').replace(/[\u0300-\u036f]/g, '') === ans.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        finish({ result: R(ok, ok ? { toneOk: true } : { toneOk: false, errorKind: sameLetters ? 'nada' : 'homofon' }), yours: <span className="zl-py">{o}</span>, answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex) });
      }} />
    </>
  );
}

function SoundChoice({ ex, done, finish }: P) {
  const w = ex.word!;
  const [picked, setPicked] = useState<string | null>(null);
  const plain = w.ps[0].map(p => p.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC')).join('');
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text">{ex.lenientTone ? <p className="display-m zl-py">{plain}</p> : <Py {...wordPy(w)} className="display-m" />}<AudioBtn text={w.f[0]} size="md" /></div>
      <p className="zl-ex__q">Kata mana yang dibaca begini?</p>
      <Choices options={ex.options!} done={done} answer={w.f[0]} picked={picked} render={(o) => <Hz t={o} className="zl-choice__zh" />} onPick={(o) => {
        setPicked(o);
        const other = content().byForm.get(o)?.[0];
        const ok = o === w.f[0];
        finish({ result: R(ok, ok ? {} : { errorKind: 'homofon' }), yours: other ? <><Hz t={o} className="zl-fb__zh" /><Py {...wordPy(other)} /><span>— {other.arti}</span></> : <Hz t={o} />, answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex) });
      }} />
    </>
  );
}

function MeaningType({ ex, done, finish }: P) {
  const w = ex.word!;
  return (
    <>
      <div className="zl-ex__prompt"><Hz t={w.f[0]} s={w.fs[0]} className="zl-ex__hanzi" /><AudioBtn text={w.f[0]} size="md" /></div>
      <p className="zl-ex__q">Ketik artinya dalam bahasa Indonesia.</p>
      <Answer done={done} placeholder="arti…" onSubmit={(v) => {
        const g = gradeMeaning(v, w.arti);
        finish({ result: g.correct ? R(true) : g.close ? { correct: true, rating: Rating.Hard } : R(false, { errorKind: 'arti' }), yours: v, answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex), explain: g.close && !g.correct ? 'Ejaanmu sedikit berbeda, tapi maksudnya sudah benar.' : undefined });
      }} />
    </>
  );
}

function hanziErrorKind(answer: string, typed: string): ErrorKind {
  const c = content();
  const conf = c.phonetics.confusables.some(g => [...typed].some(t => g.chars.includes(t)) && [...answer].some(a => g.chars.includes(a)));
  if (conf) return 'hanzi';
  const typedWord = c.byForm.get(typed)?.[0];
  const ansWord = c.byForm.get(answer)?.[0];
  if (typedWord && ansWord && typedWord.ps[0].map(p => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('') === ansWord.ps[0].map(p => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('')) return 'homofon';
  return 'hanzi';
}

function HanziProduce({ ex, done, finish }: P) {
  const w = ex.word!;
  const [tiles, setTiles] = useState(ex.kind === 'hanzi-tiles');
  const [built, setBuilt] = useState<number[]>([]);
  const z = useZh();
  const forms = w.f;
  const options = useMemo(() => ex.options ?? shuffleChars(w), [ex, w]);
  const grade = (v: string, viaTiles: boolean) => {
    const ok = forms.some(f => normHanzi(f) === normHanzi(v, content().s2t));
    finish({ result: ok ? (viaTiles && ex.kind === 'hanzi-type' ? { correct: true, rating: Rating.Hard } : R(true)) : R(false, { errorKind: hanziErrorKind(forms[0], normHanzi(v, content().s2t)) }), yours: <Hz t={v} className="zl-fb__zh" />, answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex) });
  };
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text">{ex.prompt === 'pinyin' ? <><Py {...wordPy(w)} className="display-m" /><p className="body zl-muted">{w.arti}</p></> : <p className="display-m">{w.arti}</p>}<span className="zl-badge zl-badge--outline">{[...w.f[0]].length} hanzi</span></div>
      <p className="zl-ex__q">Tulis hanzinya.</p>
      {tiles ? (
        <>
          <div className="zl-built" aria-live="polite">{built.length ? built.map((i, k) => <span key={k} className="zl-zh zl-built__ch">{z(options[i])}</span>) : <span className="zl-faint body-s">Ketuk ubin di bawah</span>}</div>
          <div className="zl-tiles">
            {options.map((o, i) => <button key={i} disabled={done || built.includes(i)} className="zl-tile zl-zh" onClick={() => { const nb = [...built, i]; setBuilt(nb); if (nb.length === [...forms[0]].length) grade(nb.map(k => options[k]).join(''), true); }}>{z(o)}</button>)}
          </div>
          <div className="zl-row-flex zl-gap-2">
            <button className="zl-btn zl-btn--ghost zl-btn--sm" disabled={done || !built.length} onClick={() => setBuilt(b => b.slice(0, -1))}><Backspace size={14} />Hapus</button>
            {ex.kind === 'hanzi-type' && <button className="zl-btn zl-btn--ghost zl-btn--sm" disabled={done} onClick={() => setTiles(false)}>Ketik saja</button>}
          </div>
        </>
      ) : (
        <>
          <Answer done={done} zh placeholder="ketik hanzi (繁 atau 简)…" onSubmit={(v) => grade(v, false)} />
          <button className="zl-btn zl-btn--ghost zl-btn--sm" disabled={done} onClick={() => setTiles(true)}>Tidak bisa mengetik hanzi? Pakai ubin (dihitung "hampir")</button>
        </>
      )}
    </>
  );
}
function shuffleChars(w: { f: string[] }) {
  const cs = [...w.f[0]];
  const extra = [...'人大不是有的我你好他'].filter(c => !cs.includes(c)).slice(0, 4);
  return [...cs, ...extra].sort(() => Math.random() - 0.5);
}

function Homophone({ ex, done, finish }: P) {
  const w = ex.word!;
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text"><Py {...wordPy(w)} className="display-m" /><p className="body-l zl-muted">{w.arti}</p></div>
      <p className="zl-ex__q">Hanzi yang mana? Hati-hati dengan homofon.</p>
      <Choices options={ex.options!} done={done} answer={w.f[0]} picked={picked} render={(o) => <Hz t={o} className="zl-choice__zh" />} onPick={(o) => {
        setPicked(o);
        const other = content().byForm.get(o)?.[0];
        finish({ result: R(o === w.f[0], o === w.f[0] ? {} : { errorKind: 'homofon' }), answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex), explain: o !== w.f[0] && other ? <>Kamu memilih <Hz t={o} /> ({other.arti}). Bunyinya sama, artinya berbeda.</> : undefined });
      }} />
    </>
  );
}

function ToneKeys({ onKey, disabled }: { onKey: (k: string) => void; disabled: boolean }) {
  return (
    <div className="zl-tonekeys" aria-label="Tombol nada">
      {[['1', 'ˉ'], ['2', 'ˊ'], ['3', 'ˇ'], ['4', 'ˋ'], ['5', '·']].map(([n, m]) => <button key={n} type="button" disabled={disabled} className={`zl-tonekey t${n}`} onClick={() => onKey(n)} aria-label={`nada ${n}`}><b>{m}</b><span>{n}</span></button>)}
    </div>
  );
}

function PinyinType({ ex, done, finish }: P) {
  const w = ex.word!;
  const [v, setV] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const submit = () => {
    const ref_ = w.ps[0];
    const c = comparePinyin(v, ref_);
    const lenient = !!ex.lenientTone;
    const correct = c.letters && (c.tones || lenient);
    finish({
      result: correct ? R(true, lenient ? {} : { toneOk: true }) : R(false, lenient ? {} : { toneOk: false, errorKind: c.letters ? 'nada' : undefined }),
      yours: <span className="zl-py">{v}</span>, answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex),
      explain: c.letters && !c.tones ? <>{lenient ? 'Nada tidak dinilai. Sebagai info, ' : 'Bunyinya benar, nadanya belum: '}{c.toneErrors.map(i => <span key={i}>suku ke-{i + 1} bernada {w.tones[0][i] === 5 ? 'netral' : w.tones[0][i]} </span>)}</> : undefined,
    });
  };
  return (
    <>
      <div className="zl-ex__prompt"><Hz t={w.f[0]} s={w.fs[0]} className="zl-ex__hanzi" /></div>
      <p className="zl-ex__q">{ex.lenientTone ? 'Tulis pinyinnya. Nada boleh dilewati (contoh: mai).' : 'Tulis pinyin lengkap dengan nadanya. Boleh angka (mai3) atau tanda nada (mǎi).'}</p>
      <form className="zl-answer" onSubmit={(e) => { e.preventDefault(); if (!done && v.trim()) submit(); }}>
        <input ref={ref} className="zl-input zl-input--big zl-py" value={v} onChange={e => setV(e.target.value)} disabled={done} placeholder={ex.lenientTone ? 'contoh: mai' : 'contoh: mai3'} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Pinyin" />
        {!ex.lenientTone && <ToneKeys disabled={done} onKey={(k) => { setV(x => x + k); ref.current?.focus(); }} />}
        <button className="zl-btn zl-btn--primary zl-btn--lg" disabled={done || !v.trim()}>Periksa</button>
      </form>
    </>
  );
}

function Classifier({ ex, done, finish }: P) {
  const w = ex.word!;
  const z = useZh();
  return (
    <>
      <div className="zl-ex__prompt"><span className="zl-ex__hanzi zl-zh">一<span className="zl-blank">？</span>{z(w.f[0], w.fs[0])}</span></div>
      <p className="zl-ex__q">Kata satuan apa untuk <b>{w.arti}</b>?</p>
      <Answer done={done} zh placeholder="kata satuan…" onSubmit={(v) => {
        const n = normHanzi(v, content().s2t).replace(/^一/, '').replace(new RegExp(w.f[0] + '$'), '');
        const ok = w.m!.includes(n);
        finish({ result: R(ok, ok ? {} : { errorKind: 'classifier' }), yours: <Hz t={`一${n}${w.f[0]}`} />, answer: <>{w.m!.map(m => <Hz key={m} t={`一${m}${w.f[0]}`} className="zl-fb__zh" />)}</>, audio: `一${w.m![0]}${w.f[0]}`, links: wordLinks(ex), explain: ok ? undefined : <>{w.f[0]} ({w.arti}) memakai {w.m!.join(' atau ')}.</> });
      }} />
    </>
  );
}

function Stroke({ ex, done, finish }: P) {
  const w = ex.word;
  const ch = ex.ch!;
  const info = content().chars[ch];
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text">
        {w && <p className="title-l">{w.arti}</p>}
        {w && <Py {...wordPy(w)} />}
        <p className="body-s zl-faint">Tulis hanzi {w && [...w.f[0]].length > 1 ? `pertama dari ${w.f[0].replace(ch, '＿')}` : ''} {info?.r ? `· radikal ${info.r}` : ''}</p>
      </div>
      {!done && <StrokeQuiz ch={ch} outline={false} onComplete={(m) => finish({ result: m <= 1 ? R(true) : m <= 4 ? { correct: true, rating: Rating.Hard } : R(false, { errorKind: 'hanzi' }), answer: <Hz t={ch} className="zl-fb__zh" />, audio: ch, explain: `Salah goresan: ${m}.` })} />}
      {done && <StrokeAnim ch={ch} size={200} />}
    </>
  );
}

// ---------------------------------------------------------------- Bunyi
function PlayBig({ text, label = 'Putar lagi', autoplay = true, slow }: { text: string; label?: string; autoplay?: boolean; slow?: boolean }) {
  useEffect(() => { if (autoplay) { const t = setTimeout(() => speak(text), 250); return () => clearTimeout(t); } }, [text, autoplay]);
  return (
    <div className="zl-row-flex zl-gap-2" style={{ justifyContent: 'center' }}>
      <button className="zl-playbig" onClick={() => speak(text)} aria-label={label}><SpeakerHigh size={36} weight="fill" /></button>
      {slow && <button className="zl-btn zl-btn--secondary zl-btn--sm" onClick={() => speak(text, { rate: 0.6 })}>Lambat</button>}
    </div>
  );
}

function ToneTap({ ex, done, finish }: P) {
  const w = ex.word!;
  const want = (ex.answer as string[]).map(Number);
  const [picked, setPicked] = useState<number[]>([]);
  const n = want.length;
  return (
    <>
      <PlayBig text={w.f[0]} slow />
      <p className="zl-ex__q">Nada setiap suku kata? ({n} suku kata · nada kamus)</p>
      <div className="zl-tonetap">
        {Array.from({ length: n }, (_, i) => (
          <div key={i} className="zl-tonetap__slot">
            <span className="zl-faint body-s">Suku {i + 1}</span>
            <div className="zl-row-flex zl-gap-1">
              {[1, 2, 3, 4, 5].map(t => <button key={t} disabled={done} className={`zl-tonekey t${t} ${picked[i] === t ? 'is-active' : ''}`} onClick={() => setPicked(p => { const np = [...p]; np[i] = t; return np; })}><b>{['', 'ˉ', 'ˊ', 'ˇ', 'ˋ', '·'][t]}</b><span>{t}</span></button>)}
            </div>
          </div>
        ))}
      </div>
      <button className="zl-btn zl-btn--primary zl-btn--lg zl-ex__submit" disabled={done || picked.filter(Boolean).length < n} onClick={() => {
        const ok = want.every((t, i) => t === picked[i]);
        finish({ result: R(ok, { toneOk: ok, errorKind: ok ? undefined : 'nada' }), yours: <span className="zl-py">{picked.join(' ')}</span>, answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex) });
      }}>Periksa</button>
    </>
  );
}

function MinimalPair({ ex, done, finish }: P) {
  const w = ex.word!;
  const groups = ex.pairs!;
  const [picked, setPicked] = useState<string | null>(null);
  const label = (py: string) => py.split(' ').map(s => markSyl(s.slice(0, -1), Number(s.slice(-1)))).join(' ');
  return (
    <>
      <PlayBig text={w.f[0]} />
      <p className="zl-ex__q">Kamu mendengar yang mana?</p>
      <Choices options={groups.map(g => g.py)} done={done} answer={ex.answer as string} picked={picked} render={(o) => {
        const g = groups.find(x => x.py === o)!;
        const ws = g.ids.map(id => content().wordById.get(id)!).filter(Boolean);
        return <span className="zl-stack"><span className="zl-py title-m">{label(o)}</span>{done && <span className="body-s zl-muted"><Hz t={ws.map(x => x.f[0]).join('、')} /> {ws[0]?.arti}</span>}</span>;
      }} onPick={(o) => { setPicked(o); finish({ result: R(o === ex.answer, { toneOk: o === ex.answer, errorKind: o === ex.answer ? undefined : 'nada' }), answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex) }); }} />
    </>
  );
}

function ListenChoice({ ex, done, finish }: P) {
  const w = ex.word!;
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <>
      <PlayBig text={w.f[0]} slow />
      <p className="zl-ex__q">Kata apa yang kamu dengar?</p>
      <Choices options={ex.options!} done={done} answer={w.f[0]} picked={picked} render={(o) => <Hz t={o} className="zl-choice__zh" />} onPick={(o) => { setPicked(o); finish({ result: R(o === w.f[0], o === w.f[0] ? {} : { errorKind: 'homofon' }), answer: wordAnswer(ex), audio: w.f[0], links: wordLinks(ex) }); }} />
    </>
  );
}

function DiffView({ typed, ref_ }: { typed: string; ref_: string }) {
  const z = useZh();
  const d = diffChars(normHanzi(typed, content().s2t), normHanzi(ref_));
  return <span className="zl-zh zl-diff">{d.answer.map((c, i) => <span key={i} className={c.ok ? '' : 'is-wrong'}>{z(c.ch)}</span>)}{d.missing.length > 0 && <span className="zl-diff__missing"> (kurang: {z(d.missing.join(''))})</span>}</span>;
}

function Dictation({ ex, done, finish }: P) {
  const s = ex.sentence!;
  return (
    <>
      <PlayBig text={s.zh} slow />
      <p className="zl-ex__q">Dengarkan, lalu ketik kalimatnya dalam hanzi (atau pinyin tanpa spasi).</p>
      <Answer done={done} zh placeholder="ketik yang kamu dengar…" onSubmit={(v) => {
        let correct: boolean, partial = false;
        if (isHan(v)) {
          const g = gradeHanzi(v, [s.zh], content().s2t);
          correct = g.correct;
          const okChars = g.diff.filter(x => x.ok).length;
          partial = !correct && okChars / [...normHanzi(s.zh)].length >= 0.8 && g.missing.length <= 1;
        } else {
          const py = s.tokens.filter(t => !t.p).flatMap(t => t.py ?? []);
          const c = comparePinyin(v, py);
          correct = c.letters && c.tones; partial = c.letters && !c.tones;
        }
        finish({ result: correct ? R(true) : partial ? { correct: true, rating: Rating.Hard } : R(false), yours: isHan(v) ? <DiffView typed={v} ref_={s.zh} /> : <span className="zl-py">{v}</span>, answer: <SentenceAnswer toks={s.tokens} tr={s.tr} />, audio: s.zh });
      }} />
    </>
  );
}

function SentenceAnswer({ toks, tr }: { toks: Tok[]; tr?: string }) {
  return <span className="zl-stack zl-gap-1"><span className="zl-fb__sentence">{toks.map((t, i) => t.p ? <span key={i} className="zl-zh">{t.t}</span> : <Ruby key={i} tok={t} pinyin />)}</span>{tr && <span className="body-s zl-muted">{tr}</span>}</span>;
}

function Shadowing({ ex, done, finish }: P) {
  const s = ex.sentence!;
  const set = useSettings();
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text"><SentenceAnswer toks={s.tokens} tr={set.translation ? s.tr : undefined} /></div>
      <div className="zl-row-flex zl-gap-2" style={{ justifyContent: 'center' }}>
        <button className="zl-btn zl-btn--secondary" onClick={() => speak(s.zh, { rate: 0.8 })}><SpeakerHigh size={16} />0,8×</button>
        <button className="zl-btn zl-btn--secondary" onClick={() => speak(s.zh, { rate: 1 })}><SpeakerHigh size={16} />1×</button>
      </div>
      <p className="zl-ex__q">Dengar, ucapkan ulang dengan suara keras, lalu nilai dirimu sendiri.</p>
      <div className="zl-row-flex zl-gap-2" style={{ justifyContent: 'center' }}>
        {([['Pas', Rating.Good, true], ['Hampir', Rating.Hard, true], ['Belum', Rating.Again, false]] as const).map(([l, r, c]) => <button key={l} disabled={done} className="zl-btn zl-btn--secondary zl-btn--lg" onClick={() => finish({ result: { correct: c, rating: r }, answer: <SentenceAnswer toks={s.tokens} tr={s.tr} /> })}>{l}</button>)}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Kalimat
function Reorder({ ex, done, finish }: P) {
  const z = useZh();
  const options = ex.options!;
  const [built, setBuilt] = useState<number[]>([]);
  const answer = ex.answer as string;
  const refs = [answer, ...(ex.drill?.type === 'susun' ? [ex.drill.jawab] : [])];
  const text = ex.text;
  const prompt = ex.kind === 'dialog' && text ? (
    <div className="zl-dialogctx">
      {text.lines.slice(Math.max(0, ex.lineIndex! - 3), ex.lineIndex! + 2).map((l, k) => {
        const idx = Math.max(0, ex.lineIndex! - 3) + k;
        return <p key={idx} className={`zl-dialogctx__line ${idx === ex.lineIndex ? 'is-gap' : ''}`}><span className="zl-zh zl-faint">{l.s ? z(l.s) + '：' : ''}</span>{idx === ex.lineIndex ? <span className="zl-blank zl-zh">{built.length ? built.map(i => z(options[i])).join('') : '＿＿＿＿'}</span> : <span className="zl-zh">{z(l.zh, l.zhs)}</span>}</p>;
      })}
      <p className="body-s zl-muted">Baris yang hilang: {text.lines[ex.lineIndex!].id}</p>
    </div>
  ) : ex.sentence ? <p className="body-l">{ex.sentence.tr}</p> : ex.grammar ? <p className="body-l">{ex.grammar.title}</p> : null;
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text">{prompt}</div>
      <p className="zl-ex__q">{ex.kind === 'dialog' ? 'Susun baris dialog yang hilang.' : 'Susun ubin menjadi kalimat yang benar.'}</p>
      {ex.kind !== 'dialog' && <div className="zl-built zl-built--sentence" aria-live="polite">{built.length ? built.map((i, k) => <button key={k} disabled={done} className="zl-tile zl-tile--placed zl-zh" onClick={() => setBuilt(b => b.filter((_, j) => j !== k))}>{z(options[i])}</button>) : <span className="zl-faint body-s">Ketuk ubin di bawah sesuai urutan</span>}</div>}
      <div className="zl-tiles">
        {options.map((o, i) => <button key={i} disabled={done || built.includes(i)} className="zl-tile zl-zh" onClick={() => setBuilt(b => [...b, i])}>{z(o)}</button>)}
      </div>
      <div className="zl-row-flex zl-gap-2">
        <button className="zl-btn zl-btn--ghost zl-btn--sm" disabled={done || !built.length} onClick={() => setBuilt(b => b.slice(0, -1))}><Backspace size={14} />Hapus</button>
        <button className="zl-btn zl-btn--primary zl-btn--lg zl-grow" disabled={done || built.length < options.length} onClick={() => {
          const v = built.map(i => options[i]).join('');
          const g = gradeHanzi(v, refs);
          const toks = ex.sentence?.tokens ?? ex.text?.lines[ex.lineIndex ?? 0]?.tokens;
          finish({ result: R(g.correct, g.correct ? {} : { errorKind: 'urutan' }), yours: <DiffView typed={v} ref_={g.best} />, answer: toks ? <SentenceAnswer toks={toks} tr={ex.sentence?.tr} /> : <Hz t={g.best} className="zl-fb__zh" />, audio: g.best, links: wordLinks(ex), explain: ex.grammar ? <>Pola: <span className="zl-zh">{ex.grammar.pattern[0]}</span> — {ex.grammar.fungsi}</> : undefined });
        }}>Periksa</button>
      </div>
    </>
  );
}

function Fill({ ex, done, finish }: P) {
  const s = ex.sentence!;
  const z = useZh();
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text">
        <p className="zl-fillsent zl-zh">{s.tokens.map((t, i) => i === ex.blank ? <span key={i} className="zl-blank">{'＿'.repeat([...t.t].length + 1)}</span> : <span key={i}>{z(t.t, t.ts)}</span>)}<AudioBtn text={s.zh} /></p>
        <p className="body zl-muted">{s.tr}</p>
      </div>
      <p className="zl-ex__q">Isi bagian yang kosong (tanpa pilihan).</p>
      <Answer done={done} zh placeholder="hanzi…" onSubmit={(v) => {
        const ans = ex.answer as string;
        const ok = normHanzi(v, content().s2t) === normHanzi(ans);
        const particle = ['的', '得', '了', '吧', '嗎', '呢', '都', '也', '在', '有', '會', '可以', '要'].includes(ans);
        const w = ex.word;
        finish({ result: R(ok, ok ? {} : { errorKind: particle ? 'pola' : hanziErrorKind(ans, normHanzi(v, content().s2t)) }), yours: <Hz t={v} className="zl-fb__zh" />, answer: <SentenceAnswer toks={s.tokens} tr={s.tr} />, audio: s.zh, links: wordLinks(ex), explain: !ok && w ? <><Hz t={ans} /> = {w.arti}</> : undefined });
      }} />
    </>
  );
}

function TypeSentence({ ex, done, finish }: P) {
  const refs = Array.isArray(ex.answer) ? ex.answer : [ex.answer];
  const isCorrect = ex.kind === 'correct';
  const prompt = ex.prompt ?? '';
  const [instr, zhPart] = splitPrompt(prompt);
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text">
        {isCorrect ? <><span className="zl-badge zl-badge--bad">Kalimat salah</span><Hz t={prompt} className="zl-ex__sentence zl-strike" /></> : <>{zhPart && <Hz t={zhPart} className="zl-ex__sentence" />}{instr && <p className="body-l zl-muted">{instr}</p>}</>}
      </div>
      <p className="zl-ex__q">{isCorrect ? 'Tulis ulang kalimat ini dengan benar.' : 'Tulis kalimat hasilnya.'}</p>
      <Answer done={done} zh initial={isCorrect ? prompt : ''} placeholder="kalimat dalam hanzi…" onSubmit={(v) => {
        const g = gradeHanzi(v, refs, content().s2t);
        finish({ result: R(g.correct, g.correct ? {} : { errorKind: g.sameCharsWrongOrder ? 'urutan' : 'pola' }), yours: <DiffView typed={v} ref_={g.best} />, answer: <span className="zl-stack">{refs.map(r => <Hz key={r} t={r} className="zl-fb__zh" />)}</span>, audio: g.best, links: wordLinks(ex), explain: ex.grammar ? grammarExplain(ex) : undefined });
      }} />
    </>
  );
}
function splitPrompt(p: string): [string, string] {
  // "他是學生。(jadikan pertanyaan)" → instruction + hanzi part
  const m = p.match(/^(.*?)\s*[（(](.+)[)）]\s*$/);
  if (m && isHan(m[1])) return [m[2], m[1]];
  if (isHan(p) && !/[a-z]/i.test(p)) return ['', p];
  return [p, ''];
}
function grammarExplain(ex: Exercise) {
  const g = ex.grammar!;
  const k = g.kesalahan?.find(x => ex.prompt && normHanzi(x.salah) === normHanzi(ex.prompt));
  return <>{k ? k.alasan : g.fungsi} <span className="zl-zh zl-faint">{g.pattern.join(' · ')}</span></>;
}

function PatternChoice({ ex, done, finish }: P) {
  const [picked, setPicked] = useState<string | null>(null);
  const prompt = ex.prompt ?? '';
  const [instr, zhPart] = splitPrompt(prompt);
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text">
        <Hz t={(zhPart || prompt).replace(/_{2,}/g, '＿＿')} className="zl-ex__sentence" />
        {instr && zhPart && <p className="body zl-muted">{instr}</p>}
      </div>
      <p className="zl-ex__q">Pilih yang tepat untuk mengisi bagian kosong.</p>
      <Choices options={ex.options!} done={done} answer={ex.answer as string} picked={picked} render={(o) => <Hz t={o} className="zl-choice__zh" />} onPick={(o) => {
        setPicked(o);
        const full = (zhPart || prompt).replace(/_{2,}/, ex.answer as string);
        finish({ result: R(o === ex.answer, o === ex.answer ? {} : { errorKind: 'pola' }), answer: <Hz t={full} className="zl-fb__zh" />, audio: full.replace(/[(（].*$/, ''), links: wordLinks(ex), explain: ex.grammar ? <>{ex.grammar.title}: {ex.grammar.fungsi}</> : undefined });
      }} />
    </>
  );
}

function TranslateZh({ ex, done, finish }: P) {
  const s = ex.sentence!;
  const [tiles, setTiles] = useState(false);
  const z = useZh();
  const [built, setBuilt] = useState<number[]>([]);
  const options = ex.options!;
  const grade = (v: string, viaTiles: boolean) => {
    const g = gradeHanzi(v, [s.zh], content().s2t);
    finish({ result: g.correct ? (viaTiles ? { correct: true, rating: Rating.Hard } : R(true)) : R(false, { errorKind: g.sameCharsWrongOrder ? 'urutan' : 'pola' }), yours: <DiffView typed={v} ref_={s.zh} />, answer: <SentenceAnswer toks={s.tokens} />, audio: s.zh, links: wordLinks(ex), explain: !g.correct ? 'Kalimat lain bisa saja benar. Jika jawabanmu juga wajar, pakai tombol "Aku sebenarnya benar".' : undefined });
  };
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text"><p className="display-m">{s.tr}</p></div>
      <p className="zl-ex__q">Terjemahkan ke bahasa Mandarin.</p>
      {tiles ? (
        <>
          <div className="zl-built zl-built--sentence">{built.length ? built.map((i, k) => <span key={k} className="zl-zh zl-built__ch">{z(options[i])}</span>) : <span className="zl-faint body-s">Ketuk ubin</span>}</div>
          <div className="zl-tiles">{options.map((o, i) => <button key={i} disabled={done || built.includes(i)} className="zl-tile zl-zh" onClick={() => setBuilt(b => [...b, i])}>{z(o)}</button>)}</div>
          <div className="zl-row-flex zl-gap-2">
            <button className="zl-btn zl-btn--ghost zl-btn--sm" disabled={done || !built.length} onClick={() => setBuilt(b => b.slice(0, -1))}><Backspace size={14} />Hapus</button>
            <button className="zl-btn zl-btn--primary zl-btn--lg zl-grow" disabled={done || built.length < options.length} onClick={() => grade(built.map(i => options[i]).join(''), true)}>Periksa</button>
          </div>
        </>
      ) : (
        <>
          <Answer done={done} zh placeholder="kalimat dalam hanzi…" onSubmit={(v) => grade(v, false)} />
          <button className="zl-btn zl-btn--ghost zl-btn--sm" disabled={done} onClick={() => setTiles(true)}>Pakai ubin (dihitung "hampir")</button>
        </>
      )}
    </>
  );
}

function TranslateId({ ex, done, finish }: P) {
  const s = ex.sentence!;
  const [py, setPy] = useState(false);
  return (
    <>
      <div className="zl-ex__prompt zl-ex__prompt--text">
        <p className="zl-fb__sentence zl-ex__sentence">{s.tokens.map((t, i) => t.p ? <span key={i} className="zl-zh">{t.t}</span> : <Ruby key={i} tok={t} pinyin={py} />)}</p>
        <span className="zl-row-flex zl-gap-2"><AudioBtn text={s.zh} /><button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => setPy(!py)}><Eye size={14} />{py ? 'Sembunyikan' : 'Tampilkan'} pinyin</button></span>
      </div>
      <p className="zl-ex__q">Terjemahkan ke bahasa Indonesia.</p>
      <Answer done={done} placeholder="terjemahan…" onSubmit={(v) => {
        const g = gradeTranslation(v, s.tr);
        finish({ result: g.correct ? R(true) : g.score >= 0.4 ? { correct: true, rating: Rating.Hard } : R(false, { errorKind: 'arti' }), yours: v, answer: <span>{s.tr}</span>, audio: s.zh, explain: !g.correct ? 'Penilaian memakai kata kunci. Kalau maknamu sama, tekan "Aku sebenarnya benar".' : undefined });
      }} />
    </>
  );
}

// ---------------------------------------------------------------- Teks
function ReadingEx({ ex, done, finish }: P) {
  const t = ex.text!;
  const set = useSettings();
  const listening = ex.kind === 'listening';
  const [py, setPy] = useState(set.pinyin);
  const [shown, setShown] = useState(!listening);
  const qs = t.questions.filter(q => q.type !== 'short' || listening === false).slice(0, listening ? 3 : 2);
  const [ans, setAns] = useState<Record<number, string>>({});
  const z = useZh();
  return (
    <>
      <div className="zl-ex__reading">
        <p className="title-m zl-zh">{z(t.title, t.titleS)} <span className="body-s zl-muted">{t.titleId}</span></p>
        <div className="zl-row-flex zl-gap-2 zl-wrap">
          <button className="zl-btn zl-btn--secondary zl-btn--sm" onClick={() => speak(t.lines.map(l => l.zh).join(''))}><SpeakerHigh size={14} />Putar teks</button>
          {shown && <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => setPy(!py)}>{py ? 'Sembunyikan' : 'Tampilkan'} pinyin</button>}
          {!shown && <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => setShown(true)}><Lightbulb size={14} />Tampilkan teks</button>}
        </div>
        {shown && <div className="zl-ex__readingtext">{t.lines.map((l, i) => <p key={i}>{l.s && <span className="zl-zh zl-faint">{z(l.s)}：</span>}{l.tokens.map((tk, k) => tk.p ? <span key={k} className="zl-zh">{z(tk.t, tk.ts)}</span> : <Ruby key={k} tok={tk} pinyin={py} />)}</p>)}</div>}
      </div>
      <ol className="zl-stack zl-gap-3">
        {qs.map((q, i) => (
          <li key={i} className="zl-stack zl-gap-2">
            <p className="title-s">{q.zh ? <Hz t={q.q} /> : q.q}</p>
            {q.type === 'tf' ? <div className="zl-row-flex zl-gap-2">{['Benar', 'Salah'].map(o => <button key={o} disabled={done} className={`zl-chip ${ans[i] === o ? 'is-active' : ''}`} onClick={() => setAns(a => ({ ...a, [i]: o }))}>{o}</button>)}</div>
              : q.type === 'mc' ? <div className="zl-row-flex zl-gap-2 zl-wrap">{q.options!.map(o => <button key={o} disabled={done} className={`zl-chip ${ans[i] === o ? 'is-active' : ''}`} onClick={() => setAns(a => ({ ...a, [i]: o }))}><Hz t={o} /></button>)}</div>
                : q.type === 'order' ? <OrderInput items={q.a as string[]} value={ans[i] ?? ''} disabled={done} onChange={v => setAns(a => ({ ...a, [i]: v }))} />
                  : <input className="zl-input" disabled={done} value={ans[i] ?? ''} onChange={e => setAns(a => ({ ...a, [i]: e.target.value }))} />}
          </li>
        ))}
      </ol>
      <button className="zl-btn zl-btn--primary zl-btn--lg zl-ex__submit" disabled={done || qs.some((_, i) => !ans[i])} onClick={() => {
        const res = qs.map((q, i) => checkQuestion(q, ans[i] ?? ''));
        const graded = res.filter(r => r !== null);
        const ok = graded.every(Boolean);
        finish({ result: R(ok), answer: <span className="zl-stack">{qs.map((q, i) => <span key={i} className="body-s">{i + 1}. {String(q.type === 'tf' ? ((q.a === true || q.a === 'Benar') ? 'Benar' : 'Salah') : Array.isArray(q.a) ? q.a.join(q.type === 'order' ? ' → ' : ' / ') : q.a)} {res[i] === true ? '✓' : res[i] === false ? '✗' : ''}</span>)}</span>, links: [{ href: `#/read/${t.id}`, label: 'Buka di pembaca' }] });
        if (!shown) setShown(true);
      }}>Periksa</button>
    </>
  );
}

