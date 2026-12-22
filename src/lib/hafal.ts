// Hafal Bertahap: decks, steps, saved progress and word exercises with "look-alike" distractors.
import { useSyncExternalStore } from 'react';
import { db } from './db';
import { content } from './content';
import { markSyl, parseMarked } from './pinyin';
import { markKnown, progress, retrievability, traceKey } from './srs';
import { speechAvailable } from './speech';
import { getSettings, setSettings } from './settings';
import type { SessionItem } from './session';
import { chunk, pickReview, seeded, shuffleWith, toneVariants, type StepSize } from './hafalCore';
import type { Exercise, ExKind } from './exercises';
import type { Trace, Word } from './types';

// ---------------------------------------------------------------- saved state (kv 'hafal', included in export)
export type BabState = {
  learned: number; // words finished, always on a step boundary
  reviewDue: boolean; // a random review is waiting before the next step
  wrong: string[]; // word ids answered wrong recently in this deck (cleared when answered right)
  exam?: { last: number; best: number; at: number };
  checks?: Record<string, { last: number; best: number; at: number }>;
  flash?: { known: number; total: number; at: number }; // last full flashcard review // group tests by steps key ("0-2")
};
export type QKind = 'meaning-choice' | 'word-choice' | 'pinyin-choice' | 'sound-choice' | 'pinyin-type' | 'meaning-type' | 'listen-choice';
export type Focus = 'arti' | 'bunyi' | 'keduanya';
/** Which side of a word a question tests: its meaning or how it is read. */
export const Q_FOCUS: Record<QKind, 'arti' | 'bunyi'> = { 'meaning-choice': 'arti', 'word-choice': 'arti', 'meaning-type': 'arti', 'pinyin-choice': 'bunyi', 'sound-choice': 'bunyi', 'pinyin-type': 'bunyi', 'listen-choice': 'bunyi' };
export const Q_LABEL: Record<QKind, string> = {
  'meaning-choice': 'Hanzi → arti', 'word-choice': 'Arti → kata', 'pinyin-choice': 'Hanzi → cara baca', 'sound-choice': 'Cara baca → kata',
  'pinyin-type': 'Ketik pinyin', 'meaning-type': 'Ketik arti', 'listen-choice': 'Dengar → kata',
};
export const ALL_Q: QKind[] = ['meaning-choice', 'word-choice', 'pinyin-choice', 'sound-choice', 'pinyin-type', 'meaning-type', 'listen-choice'];

export type HafalOpts = {
  tones: boolean; // false = pinyin graded on letters only, no tone-choice questions
  kinds: QKind[];
  focus: Focus;
  need: 1 | 2; // correct answers per word in a drill
  intro: 'selalu' | 'baru' | 'lewati';
  strokes: boolean; // stroke animation on the intro card
  review: boolean; // random review between steps
  reviewN: 5 | 10 | 15;
  order: 'buku' | 'acak';
  show: 'arti' | 'baca'; // answer options: meaning only, or pinyin + meaning
  checkEvery: 0 | 2 | 3 | 4; // combined test after every N steps (0 = off)
  ask: Ask; // question direction, Quizlet-test style; 'rinci' = the detailed question-type settings
};

/** Two sides of a card: the hanzi, and its definition (reading + meaning). */
export type Ask = 'campur' | 'hanzi' | 'def' | 'rinci';
export const ASK_LABEL: Record<Ask, string> = { campur: 'Campur dua arah', hanzi: 'Hanzi → arti & bunyi', def: 'Arti & bunyi → hanzi', rinci: 'Rinci (pilih jenis soal)' };
export const ASK_SHORT: Record<Ask, string> = { campur: 'Campur', hanzi: 'Hanzi → arti & bunyi', def: 'Arti & bunyi → hanzi', rinci: 'Rinci' };
export const DEFAULT_OPTS: HafalOpts = { tones: true, focus: 'keduanya', kinds: ['meaning-choice', 'word-choice', 'pinyin-choice', 'sound-choice', 'pinyin-type', 'listen-choice'], need: 2, intro: 'baru', strokes: true, review: true, reviewN: 10, order: 'buku', show: 'baca', ask: 'campur', checkEvery: 3 };

export const PRESETS: { id: string; label: string; what: string; opts: Partial<HafalOpts>; noWriting?: boolean }[] = [
  { id: 'lengkap', label: 'Semua jenis soal', what: 'Pinyin, dengar, ketik, nada dinilai, benar 2×', opts: { ...DEFAULT_OPTS, ask: 'rinci' }, noWriting: false },
  { id: 'tanpa-tulis', label: 'Tanpa tulis', what: 'Tanpa mengetik atau menulis; cukup pilih', opts: { strokes: false }, noWriting: true },
  { id: 'tanpa-nada', label: 'Tanpa nada', what: 'Arti + cara baca, nada tidak dinilai', opts: { ...DEFAULT_OPTS, tones: false, ask: 'rinci' } },
  { id: 'arti', label: 'Arti saja', what: 'Hanzi ↔ arti', opts: { ...DEFAULT_OPTS, ask: 'rinci', focus: 'arti', show: 'arti', kinds: [...DEFAULT_OPTS.kinds, 'meaning-type'] } },
  { id: 'bunyi', label: 'Cara baca saja', what: 'Hanzi ↔ pinyin dan suara', opts: { ...DEFAULT_OPTS, ask: 'rinci', focus: 'bunyi' } },
  { id: 'cepat', label: 'Ulang cepat', what: 'Benar 1×, tanpa kenalan dan ulang acak', opts: { need: 1, intro: 'lewati', strokes: false, review: false } },
];
export function presetActive(o: HafalOpts, p: Partial<HafalOpts>, noWriting?: boolean) {
  if (noWriting !== undefined && noWriting !== getSettings().noWriting) return false;
  return (Object.keys(p) as (keyof HafalOpts)[]).every(k => JSON.stringify(k === 'kinds' ? [...(p.kinds ?? [])].sort() : p[k]) === JSON.stringify(k === 'kinds' ? [...o.kinds].sort() : o[k]));
}

export type Grouping = 'bab' | 'jenis' | 'tema' | 'mirip';
export type MiripKind = 'bentuk' | 'hanzi' | 'radikal' | 'bunyi';
export type HafalState = {
  opts: HafalOpts;
  group: Grouping; // how the Hafal home lists decks
  scope: number | null; // for jenis/tema decks: only lessons 0..scope (null = all)
  mirip: MiripKind; // which kind of "mirip & sekeluarga" groups the home lists
  size: StepSize;
  bab: Record<string, BabState>;
  stars: string[];
  records: Record<string, { match?: number; sprint?: number }>;
  last?: { deck: string; at: number };
  cardDir: 'kata' | 'arti' | 'audio';
  flashMode: 'review' | 'hafal'; // Kartu: each card once (check) or repeated until remembered
  flashShuffle: boolean;
};

const DEFAULT: HafalState = { opts: DEFAULT_OPTS, group: 'bab', scope: null, mirip: 'bentuk', size: 10, bab: {}, stars: [], records: {}, cardDir: 'kata', flashMode: 'review', flashShuffle: true };
let state: HafalState = { ...DEFAULT };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export async function initHafal() {
  try {
    const row = await db.kv.get('hafal');
    const v = (row?.value as Partial<HafalState>) ?? {};
    const o = { ...DEFAULT_OPTS, ...(v.opts ?? {}) };
    if (v.opts && !('ask' in v.opts)) o.ask = 'campur';
    // options saved before "cara baca" questions existed: switch the new question type on
    if (v.opts && !('focus' in v.opts) && !o.kinds.includes('sound-choice')) o.kinds = [...o.kinds, 'sound-choice', ...(o.kinds.includes('pinyin-choice') ? [] : ['pinyin-choice' as QKind])];
    state = { ...DEFAULT, ...v, opts: o };
  } catch { state = { ...DEFAULT }; }
  emit();
}

export const hafal = () => state;
export function useHafal(): HafalState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
}

function save(next: HafalState) {
  state = next;
  emit();
  db.kv.put({ key: 'hafal', value: state }).catch(() => {});
}

export const babState = (deck: string): BabState => state.bab[deck] ?? { learned: 0, reviewDue: false, wrong: [] };
export function setBab(deck: string, patch: Partial<BabState>) {
  save({ ...state, bab: { ...state.bab, [deck]: { ...babState(deck), ...patch } }, last: { deck, at: Date.now() } });
}
export const setHafal = (patch: Partial<HafalState>) => save({ ...state, ...patch });
/** Save the score of a test over several steps; returns the stored record. */
export function saveCheck(deck: string, key: string, score: number) {
  const b = babState(deck);
  const prev = b.checks?.[key];
  const rec = { last: score, best: Math.max(score, prev?.best ?? 0), at: Date.now() };
  setBab(deck, { checks: { ...(b.checks ?? {}), [key]: rec } });
  return rec;
}
/**
 * A passed exam finishes the deck, whatever step it was on. Words answered right count as known in the
 * review schedule too (traces never tested get a first "Good"); wrong ones keep their own bad mark.
 */
export async function passDeck(d: Deck, right: Word[]) {
  setBab(d.id, { learned: d.words.length, reviewDue: false });
  await markKnown(right, 'sedang');
  if (!/^\d+$/.test(d.id)) return;
  // the lesson path: its words are known, so step 1 "Kenali" is done (grammar and reading are not)
  const key = `lesson:${d.id}`;
  const cur = ((await db.kv.get(key).catch(() => undefined))?.value as { done?: string[] } | undefined) ?? {};
  await db.kv.put({ key, value: { ...cur, done: [...new Set([...(cur.done ?? []), 'kenali'])] } }).catch(() => {});
}
/** The next lesson deck, for "lanjut Bab n". */
export function nextLessonDeck(id: string): string | null {
  if (!/^\d+$/.test(id)) return null;
  const n = Number(id) + 1;
  return content().book.lessons.some(l => l.n === n) ? String(n) : null;
}
export const setOpts = (patch: Partial<HafalOpts>) => save({ ...state, opts: { ...state.opts, ...patch } });
export const opts = () => state.opts;

export function toggleStar(id: string) {
  const stars = state.stars.includes(id) ? state.stars.filter(s => s !== id) : [...state.stars, id];
  save({ ...state, stars });
}
export const isStarred = (id: string) => state.stars.includes(id);

export function noteWrong(deck: string, ids: string[], rightIds: string[] = []) {
  const b = babState(deck);
  const wrong = [...new Set([...b.wrong.filter(id => !rightIds.includes(id)), ...ids])].slice(-40);
  setBab(deck, { wrong });
}

export function setRecord(deck: string, kind: 'match' | 'sprint', value: number) {
  const r = state.records[deck] ?? {};
  const better = kind === 'match' ? (r.match === undefined || value < r.match) : (r.sprint === undefined || value > r.sprint);
  if (better) save({ ...state, records: { ...state.records, [deck]: { ...r, [kind]: value } } });
  return better;
}

// ---------------------------------------------------------------- decks
export type Deck = { id: string; title: string; zh?: string; note?: string; words: Word[]; ladder: boolean };

export function deck(id: string): Deck {
  const c = content();
  if (/^\d+$/.test(id)) {
    const n = Number(id);
    const l = c.book.lessons.find(x => x.n === n);
    return { id, title: n === 0 ? 'Bab 0 · Pelafalan' : `Bab ${n}`, zh: l?.zh, words: ordered(id, c.words.filter(w => w.lesson === n)), ladder: true };
  }
  const fam = /^(mr|kh|rd|bn)-(.+?)(?:@(\d+))?$/.exec(id);
  if (fam) return familyDeck(id, fam[1] as 'mr' | 'kh' | 'rd' | 'bn', fam[2], fam[3] === undefined ? null : Number(fam[3]));
  const cat = /^(jk|tm)-([a-z]+)(?:@(\d+))?$/.exec(id);
  if (cat) {
    const [, kind, key, sc] = cat;
    const scope = sc === undefined ? null : Number(sc);
    const inScope = (w: Word) => w.lesson !== 'W' && (scope === null || (w.lesson as number) <= scope);
    const range = scope === null ? '' : ` · Bab 0–${scope}`;
    if (kind === 'jk') {
      const g = CLASS_GROUPS.find(x => x.id === key);
      return { id, title: (g?.title ?? key) + range, zh: g?.zh, words: ordered(id, c.words.filter(w => inScope(w) && !!g?.cls.includes(w.cls))), ladder: true };
    }
    const t = c.topics.find(x => x.id === key);
    const words = (t?.words ?? []).map(wid => c.wordById.get(wid)!).filter(w => w && inScope(w));
    return { id, title: (t?.title ?? key) + range, zh: t?.zh, words: ordered(id, words), ladder: true };
  }
  if (id === 'kelas') return { id, title: 'Kata instruksi kelas', words: ordered(id, c.words.filter(w => w.lesson === 'W')), ladder: true };
  if (id === 'bintang') return { id, title: 'Berbintang', words: state.stars.map(s => c.wordById.get(s)!).filter(Boolean), ladder: false };
  if (id === 'lemah') return { id, title: 'Kata lemahku', words: weakWords(20), ladder: false };
  if (id.startsWith('g')) {
    const ls = id.slice(1).split('-').map(Number).filter(n => !Number.isNaN(n));
    return { id, title: `Gabungan Bab ${ls.join(', ')}`, words: c.words.filter(w => w.lesson !== 'W' && ls.includes(w.lesson as number)), ladder: false };
  }
  return { id, title: id, words: [], ladder: false };
}

/** Random order is seeded by the deck id, so the steps stay the same every visit. */
function ordered(id: string, words: Word[]) {
  if (state.opts.order !== 'acak') return words;
  let h = 2166136261;
  for (const ch of id + ':zilu') h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return shuffleWith(words, seeded(h));
}

export const steps = (d: Deck) => chunk(d.words, state.size);

/** Word-class groups for "per jenis kata" (classes as in 時代華語). */
export const CLASS_GROUPS: { id: string; title: string; zh: string; cls: string[] }[] = [
  { id: 'kerja', title: 'Kata kerja', zh: '動詞 V', cls: ['v', 'vst', 'vaux'] },
  { id: 'sifat', title: 'Kata sifat (Vs)', zh: '形容詞 Vs', cls: ['vs'] },
  { id: 'benda', title: 'Kata benda', zh: '名詞 N', cls: ['n'] },
  { id: 'satuan', title: 'Kata satuan', zh: '量詞 M', cls: ['m'] },
  { id: 'keterangan', title: 'Kata keterangan', zh: '副詞 Adv', cls: ['adv'] },
  { id: 'bilangan', title: 'Bilangan', zh: '數詞 Num', cls: ['num'] },
  { id: 'ganti', title: 'Kata ganti & penunjuk', zh: '代詞 Pron/Det', cls: ['pron', 'det'] },
  { id: 'tempat', title: 'Kata tempat', zh: '地方詞', cls: ['tempat'] },
  { id: 'tugas', title: 'Partikel, kata depan & sambung', zh: '虛詞 Ptc/Prep/Conj', cls: ['ptc', 'prep', 'konj'] },
  { id: 'ungkapan', title: 'Sapaan & ungkapan', zh: '問候語', cls: ['sapaan', 'frasa'] },
];

// ---------------------------------------------------------------- "mirip & sekeluarga" groups
const RADICAL_ID: Record<string, string> = {
  口: 'mulut', 木: 'pohon, kayu', 亻: 'orang', 人: 'orang', 氵: 'air', 日: 'matahari, hari', 女: 'perempuan', 言: 'kata, bicara', 辶: 'berjalan',
  宀: 'atap, rumah', 心: 'hati', 忄: 'hati, perasaan', 糹: 'benang', 阝: 'bukit / kota', 足: 'kaki', 一: 'satu', 囗: 'kurungan', 巾: 'kain',
  土: 'tanah', 广: 'bangunan', 八: 'delapan', 艹: 'rumput, tanaman', 月: 'bulan / daging', 王: 'raja, permata', 貝: 'kerang, uang', 釒: 'logam',
  '⺮': 'bambu', 隹: 'burung', 十: 'sepuluh', 儿: 'kaki manusia', 子: 'anak', 大: 'besar', 彳: 'langkah', 飠: 'makanan', 走: 'berlari',
  目: 'mata', 門: 'pintu', 扌: 'tangan', 衤: 'pakaian', 火: 'api', 灬: 'api', 金: 'logam', 車: 'kendaraan', 雨: 'hujan', 馬: 'kuda', 魚: 'ikan',
};
const famWords = () => content().words.filter(w => w.lesson !== 'W' && w.cls !== 'instruksi' && w.cls !== 'nama');
const inScopeW = (scope: number | null) => (w: Word) => scope === null || (w.lesson as number) <= scope;
const plainSyl = (w: Word) => w.ps[0].map(p => parseMarked(p).base).join('');

/** Groups of each "mirip" kind: key → words (all lessons). Built once per content load. */
let famCache: { [k in 'mr' | 'kh' | 'rd' | 'bn']: Map<string, Word[]> } | null = null;
function families() {
  if (famCache) return famCache;
  const c = content();
  const ws = famWords();
  const mr = new Map<string, Word[]>();
  c.phonetics.confusables.forEach((g, i) => {
    const list = ws.filter(w => [...w.f[0]].some(ch => g.chars.includes(ch)));
    if (list.length >= 2) mr.set(String(i), list.sort((a, b) => g.chars.findIndex(ch => a.f[0].includes(ch)) - g.chars.findIndex(ch => b.f[0].includes(ch))));
  });
  const kh = new Map<string, Word[]>();
  for (const w of ws) for (const ch of new Set([...w.f[0]])) { if (!kh.has(ch)) kh.set(ch, []); kh.get(ch)!.push(w); }
  for (const [ch, list] of [...kh]) if (list.length < 3) kh.delete(ch);
  const rd = new Map<string, Word[]>();
  const radChars = new Map<string, Set<string>>();
  for (const w of ws) for (const ch of new Set([...w.f[0]])) {
    const r = c.chars[ch]?.r;
    if (!r) continue;
    if (!rd.has(r)) { rd.set(r, []); radChars.set(r, new Set()); }
    if (!rd.get(r)!.includes(w)) rd.get(r)!.push(w);
    radChars.get(r)!.add(ch);
  }
  for (const [r] of [...rd]) if ((radChars.get(r)?.size ?? 0) < 4) rd.delete(r);
  const bn = new Map<string, Word[]>();
  for (const w of ws) { const k = plainSyl(w); if (!bn.has(k)) bn.set(k, []); bn.get(k)!.push(w); }
  for (const [k, list] of [...bn]) if (new Set(list.map(w => w.f[0])).size < 2) bn.delete(k);
  famCache = { mr, kh, rd, bn };
  return famCache;
}

function familyDeck(id: string, kind: 'mr' | 'kh' | 'rd' | 'bn', key: string, scope: number | null): Deck {
  const f = families();
  const c = content();
  const range = scope === null ? '' : ` · Bab 0–${scope}`;
  if (kind === 'mr' && key === 'all') {
    const words = [...new Map([...f.mr.values()].flat().map(w => [w.id, w])).values()].filter(inScopeW(scope));
    return { id, title: 'Semua hanzi mirip' + range, zh: '形近字', note: 'Semua kelompok hanzi mirip, berurutan per kelompok supaya yang mirip dilatih berdekatan.', words, ladder: true };
  }
  const words = (f[kind].get(key) ?? []).filter(inScopeW(scope));
  if (kind === 'mr') {
    const g = c.phonetics.confusables[Number(key)];
    return { id, title: `Mirip: ${g?.chars.join(' · ') ?? key}` + range, zh: '形近字', note: g?.note, words, ladder: true };
  }
  if (kind === 'kh') {
    const single = c.words.find(w => w.f[0] === key);
    return { id, title: `Kata ber-${key}` + range, zh: `${key} ${single ? single.ps[0].join('') : ''}`.trim(), note: single ? `${key} = ${single.arti}` : `Semua kata yang memakai ${key}`, words, ladder: true };
  }
  if (kind === 'rd') {
    const chars = [...new Set(words.flatMap(w => [...w.f[0]]).filter(ch => c.chars[ch]?.r === key))];
    return { id, title: `Radikal ${key}` + range, zh: RADICAL_ID[key] ?? '', note: `Hanzi: ${chars.join(' ')}`, words, ladder: true };
  }
  const forms = [...new Set(words.map(w => w.ps[0].join('')))];
  return { id, title: `Bunyi “${key}”` + range, zh: forms.join(' / '), note: 'Bunyinya sama atau hanya beda nada.', words, ladder: true };
}

/** Deck ids for the current grouping and scope. */
export function groupDecks(group: Grouping, scope: number | null, mirip: MiripKind = 'bentuk'): string[] {
  const sc = scope === null ? '' : `@${scope}`;
  if (group === 'mirip') {
    const f = families();
    const by = (m: Map<string, Word[]>) => [...m.entries()].sort((a, b) => b[1].length - a[1].length).map(([k]) => k);
    if (mirip === 'bentuk') return [`mr-all${sc}`, ...[...f.mr.keys()].map(k => `mr-${k}${sc}`)];
    if (mirip === 'hanzi') return by(f.kh).map(k => `kh-${k}${sc}`);
    if (mirip === 'radikal') return by(f.rd).map(k => `rd-${k}${sc}`);
    return by(f.bn).map(k => `bn-${k}${sc}`);
  }
  if (group === 'jenis') return CLASS_GROUPS.map(g => `jk-${g.id}${sc}`);
  if (group === 'tema') return content().topics.map(t => `tm-${t.id}${sc}`);
  return [...content().book.lessons.map(l => String(l.n)), 'kelas'];
}

/** Words that need attention: open errors, misses in Hafal, low recall of the meaning trace. */
export function weakWords(limit = 20): Word[] {
  const c = content();
  const p = progress();
  const score = new Map<string, number>();
  const add = (id: string, s: number) => { if (c.wordById.has(id)) score.set(id, (score.get(id) ?? 0) + s); };
  for (const e of p.errors) add(e.itemId, 1);
  for (const b of Object.values(state.bab)) for (const id of b.wrong) add(id, 1.5);
  const now = new Date();
  for (const id of p.words.keys()) {
    const r = p.traces.get(traceKey(id, 'R'));
    if (r && r.card.reps > 0) { const rec = retrievability(r, now); if (rec < 0.8) add(id, (0.8 - rec) * 3); if (r.card.lapses > 0) add(id, 0.3 * r.card.lapses); }
  }
  return [...score.entries()].filter(([, s]) => s >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => c.wordById.get(id)!);
}

export function reviewSet(d: Deck, learnedWords: Word[], n = 10): Word[] {
  const p = progress();
  const now = new Date();
  const b = babState(d.id);
  const ids = pickReview(learnedWords.map(w => {
    const r = p.traces.get(traceKey(w.id, 'R'));
    return { id: w.id, wrong: b.wrong.includes(w.id), recall: r && r.card.reps > 0 ? retrievability(r, now) : 0.5 };
  }), n);
  const c = content();
  return ids.map(id => c.wordById.get(id)!);
}

// ---------------------------------------------------------------- distractors
const toneless = (w: Word) => w.ps[0].map(p => parseMarked(p).base).join('');
const lessonOf = (w: Word) => (w.lesson === 'W' ? 0 : w.lesson);

/**
 * Wrong options that look or sound like `w`, in priority order:
 * look-alike hanzi → shared hanzi → homophone → same word class in the same lesson → same lesson → earlier lessons.
 */
export function lookalikes(w: Word, n = 3): Word[] {
  const c = content();
  const maxL = Math.max(lessonOf(w), 1);
  const pool = c.words.filter(x => x.id !== w.id && x.f[0] !== w.f[0] && x.arti !== w.arti && (x.lesson === 'W' ? w.lesson === 'W' : (x.lesson as number) <= maxL + 1));
  const chars = [...w.f[0]];
  const confChars = new Set(c.phonetics.confusables.filter(g => chars.some(ch => g.chars.includes(ch))).flatMap(g => g.chars).filter(ch => !chars.includes(ch)));
  const tiers: Word[][] = [
    pool.filter(x => [...x.f[0]].some(ch => confChars.has(ch))),
    pool.filter(x => [...x.f[0]].some(ch => chars.includes(ch))),
    pool.filter(x => toneless(x) === toneless(w)),
    pool.filter(x => x.lesson === w.lesson && x.cls === w.cls && [...x.f[0]].length === chars.length),
    pool.filter(x => x.lesson === w.lesson),
    pool,
  ];
  const out: Word[] = [];
  for (const tier of tiers) for (const x of shuffleWith(tier)) {
    if (out.length >= n) return out;
    if (!out.some(o => o.id === x.id || o.arti === x.arti || o.f[0] === x.f[0])) out.push(x);
  }
  return out;
}

const plain = (p: string[]) => p.map(x => parseMarked(x).base.replace(/v/g, 'ü')).join('');
export const plainPy = (w: Word) => plain(w.ps[0]);

/** Words that sound close to `w` (same toneless syllables first, then same first syllable or initial), for "cara baca → kata". */
export function soundAlikes(w: Word, n = 3): Word[] {
  const c = content();
  const me = plainPy(w);
  const first = parseMarked(w.ps[0][0]).base;
  const ini = first.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?/)?.[0] ?? '';
  const pool = c.words.filter(x => x.id !== w.id && x.f[0] !== w.f[0] && (x.lesson === 'W' ? w.lesson === 'W' : (x.lesson as number) <= Math.max(lessonOf(w), 1) + 1));
  const tiers = [
    pool.filter(x => plainPy(x) === me),
    pool.filter(x => parseMarked(x.ps[0][0]).base === first && x.ps[0].length === w.ps[0].length),
    pool.filter(x => ini && parseMarked(x.ps[0][0]).base.startsWith(ini) && x.ps[0].length === w.ps[0].length && x.lesson === w.lesson),
    lookalikes(w, 3),
  ];
  const out: Word[] = [];
  for (const tier of tiers) for (const x of shuffleWith(tier)) {
    if (out.length >= n) return out;
    if (!out.some(o => o.f[0] === x.f[0]) && x.f[0] !== w.f[0]) out.push(x);
  }
  return out;
}

/** Toneless reading options: the readings of words that sound or look alike. */
function plainOptions(w: Word): string[] {
  const me = plainPy(w);
  const opts = new Set([me]);
  for (const x of [...soundAlikes(w, 6), ...lookalikes(w, 6)]) { if (opts.size >= 4) break; const p = plainPy(x); if (p !== me) opts.add(p); }
  return shuffleWith([...opts]);
}

export function pinyinOptions(w: Word): string[] {
  const syls = w.ps[0].map(p => { const s = parseMarked(p); return [s.base, s.tone] as [string, number]; });
  const render = (v: [string, number][]) => v.map(([b, t]) => markSyl(b, t)).join('');
  const correct = w.ps[0].join('');
  const opts = new Set([correct, ...toneVariants(syls, 3).map(render)]);
  for (const x of lookalikes(w, 3)) if (opts.size < 4) opts.add(x.ps[0].join(''));
  return shuffleWith([...opts].slice(0, 4));
}

/** What an answer option shows for a word: its meaning, or "pinyin — meaning" when the option "cara baca" is on. */
export const answerLabel = (w: Word, show = state.opts.show) => (show === 'baca' ? `${w.ps[0].join('')} — ${w.arti}` : w.arti);

// ---------------------------------------------------------------- exercises
let seq = 0;
const k = (s: string) => `hf:${s}#${++seq}`;
export const TRACE_OF: Partial<Record<ExKind, Trace>> = { 'meaning-choice': 'R', 'meaning-type': 'R', 'word-choice': 'P', 'sound-choice': 'P', 'pinyin-choice': 'T', 'pinyin-type': 'T', 'listen-choice': 'A' };
/** Trace an answer is recorded on. Without tones, pinyin questions train the sound (A), not the tone trace. */
export const traceFor = (ex: Exercise): Trace => ((ex.kind === 'pinyin-type' || ex.kind === 'pinyin-choice') && ex.lenientTone ? 'A' : TRACE_OF[ex.kind] ?? 'R');

export function hafalExercise(w: Word, kind: ExKind): Exercise {
  const base = { itemId: w.id, word: w, trace: TRACE_OF[kind] ?? 'R' } as const;
  switch (kind) {
    case 'meaning-type': return { ...base, key: k(`mt:${w.id}`), kind, answer: w.arti };
    case 'meaning-choice': { const show = state.opts.ask === 'rinci' ? state.opts.show : 'baca'; return { ...base, key: k(`mc:${w.id}`), kind, options: shuffleWith([answerLabel(w, show), ...lookalikes(w).map(x => answerLabel(x, show))]), answer: answerLabel(w, show) }; }
    case 'word-choice': return { ...base, key: k(`wc:${w.id}`), kind, options: shuffleWith([w.f[0], ...lookalikes(w).map(x => x.f[0])]), answer: w.f[0], prompt: state.opts.ask === 'rinci' ? undefined : 'def' };
    case 'listen-choice': return { ...base, key: k(`lc:${w.id}`), kind, options: shuffleWith([w.f[0], ...lookalikes(w).map(x => x.f[0])]), answer: w.f[0] };
    case 'pinyin-choice': return state.opts.tones
      ? { ...base, key: k(`pc:${w.id}`), kind, options: pinyinOptions(w), answer: w.ps[0].join('') }
      : { ...base, key: k(`pc:${w.id}`), kind, trace: 'A', lenientTone: true, options: plainOptions(w), answer: plainPy(w) };
    case 'sound-choice': return { ...base, key: k(`sc:${w.id}`), kind, lenientTone: !state.opts.tones, options: shuffleWith([w.f[0], ...soundAlikes(w).map(x => x.f[0])]), answer: w.f[0] };
    default: return { ...base, key: k(`py:${w.id}`), kind: 'pinyin-type', trace: state.opts.tones ? 'T' : 'A', answer: w.py[0], lenientTone: !state.opts.tones };
  }
}

const pick = <T,>(xs: [T, number][]): T => { const tot = xs.reduce((a, x) => a + x[1], 0); let r = Math.random() * tot; for (const [v, wt] of xs) { r -= wt; if (r <= 0) return v; } return xs[0][0]; };
const audioOk = () => speechAvailable();
/** Pinyin typing is skipped for long phrases, which are hard to type and better tested by meaning. */
const typable = (w: Word) => w.ps[0].length <= 3;

/** Stage 0 = recognise, stage 1 = recall, 'mix' = one question in a review or exam. Only the kinds enabled in the options are used. */
export const TYPED_Q: QKind[] = ['pinyin-type', 'meaning-type'];

export function stageKind(w: Word, stage: 0 | 1 | 'mix'): ExKind {
  const o = state.opts;
  // card-direction modes: hanzi ↔ definition (reading + meaning), like a Quizlet test
  if (o.ask === 'hanzi') return 'meaning-choice';
  if (o.ask === 'def') return 'word-choice';
  if (o.ask === 'campur') return stage === 0 ? 'meaning-choice' : stage === 1 ? 'word-choice' : Math.random() < 0.5 ? 'meaning-choice' : 'word-choice';
  const on = (q: QKind) => o.kinds.includes(q) && (o.focus === 'keduanya' || Q_FOCUS[q] === o.focus) && (q !== 'listen-choice' || audioOk()) && !(getSettings().noWriting && TYPED_Q.includes(q));
  const weights: Record<0 | 1 | 'mix', [QKind, number][]> = {
    0: [['meaning-choice', 5], ['pinyin-choice', 3], ['listen-choice', 2]],
    1: [['word-choice', 4], ['sound-choice', 3], ['pinyin-type', typable(w) ? 3 : 0], ['meaning-type', 2], ['pinyin-choice', typable(w) ? 0 : 2]],
    mix: [['word-choice', 3], ['meaning-choice', 3], ['pinyin-choice', 2], ['sound-choice', 2], ['pinyin-type', typable(w) ? 2 : 0], ['meaning-type', 1], ['listen-choice', 1]],
  };
  const use = (list: [QKind, number][]) => list.filter(([q, wt]) => wt > 0 && on(q));
  let list = use(weights[stage]);
  if (!list.length) list = use([...weights[0], ...weights[1]].map(([q]) => [q, 1] as [QKind, number]));
  if (!list.length) return getSettings().noWriting ? 'word-choice' : 'meaning-choice';
  return pick<ExKind>(list);
}

export function applyPreset(p: (typeof PRESETS)[number]) {
  setOpts(p.opts);
  if (p.noWriting !== undefined) setSettings({ noWriting: p.noWriting });
}

// ---------------------------------------------------------------- "tanpa tulis" for every session
const WRITING: Partial<Record<ExKind, true>> = { 'meaning-type': true, 'hanzi-type': true, 'pinyin-type': true, classifier: true, stroke: true, dictation: true, fill: true, 'translate-id': true, correct: true, transform: true };

/**
 * With "tanpa tulis" on, an exercise that needs typing or stroke writing becomes a choice exercise on the same
 * word and memory trace, or is dropped when there is no fair equivalent (grammar rewrites, ID translation).
 */
export function adaptNoWriting<T extends SessionItem>(item: T): SessionItem | null {
  if (!getSettings().noWriting || item.kind === 'intro' || !WRITING[item.kind as ExKind]) return item;
  const ex = item as unknown as Exercise;
  const w = ex.word;
  if (!w || w.lesson === undefined) return null;
  const to: Partial<Record<ExKind, ExKind>> = { 'meaning-type': 'meaning-choice', 'hanzi-type': 'word-choice', 'pinyin-type': 'pinyin-choice', dictation: 'listen-choice', fill: 'word-choice' };
  const kind = to[ex.kind];
  if (!kind) return null;
  const e = hafalExercise(w, kind);
  return { ...e, trace: ex.trace === 'G' || ex.trace === 'X' ? e.trace : ex.trace };
}
export const adaptList = (items: SessionItem[]) => items.map(adaptNoWriting).filter((x): x is SessionItem => !!x);
