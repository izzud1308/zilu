// Hafal Bertahap: decks, steps, saved progress and word exercises with "look-alike" distractors.
import { useSyncExternalStore } from 'react';
import { db } from './db';
import { content } from './content';
import { markSyl, parseMarked } from './pinyin';
import { progress, retrievability, traceKey } from './srs';
import { speechAvailable } from './speech';
import { chunk, pickReview, shuffleWith, toneVariants, type StepSize } from './hafalCore';
import type { Exercise, ExKind } from './exercises';
import type { Trace, Word } from './types';

// ---------------------------------------------------------------- saved state (kv 'hafal', included in export)
export type BabState = {
  learned: number; // words finished, always on a step boundary
  reviewDue: boolean; // a random review is waiting before the next step
  wrong: string[]; // word ids answered wrong recently in this deck (cleared when answered right)
  exam?: { last: number; best: number; at: number };
};
export type HafalState = {
  size: StepSize;
  bab: Record<string, BabState>;
  stars: string[];
  records: Record<string, { match?: number; sprint?: number }>;
  last?: { deck: string; at: number };
  cardDir: 'kata' | 'arti' | 'audio';
};

const DEFAULT: HafalState = { size: 10, bab: {}, stars: [], records: {}, cardDir: 'kata' };
let state: HafalState = { ...DEFAULT };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export async function initHafal() {
  try {
    const row = await db.kv.get('hafal');
    state = { ...DEFAULT, ...((row?.value as Partial<HafalState>) ?? {}) };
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
export type Deck = { id: string; title: string; zh?: string; words: Word[]; ladder: boolean };

export function deck(id: string): Deck {
  const c = content();
  if (/^\d+$/.test(id)) {
    const n = Number(id);
    const l = c.book.lessons.find(x => x.n === n);
    return { id, title: n === 0 ? 'Bab 0 · Pelafalan' : `Bab ${n}`, zh: l?.zh, words: c.words.filter(w => w.lesson === n), ladder: true };
  }
  if (id === 'kelas') return { id, title: 'Kata instruksi kelas', words: c.words.filter(w => w.lesson === 'W'), ladder: true };
  if (id === 'bintang') return { id, title: 'Berbintang', words: state.stars.map(s => c.wordById.get(s)!).filter(Boolean), ladder: false };
  if (id === 'lemah') return { id, title: 'Kata lemahku', words: weakWords(20), ladder: false };
  if (id.startsWith('g')) {
    const ls = id.slice(1).split('-').map(Number).filter(n => !Number.isNaN(n));
    return { id, title: `Gabungan Bab ${ls.join(', ')}`, words: c.words.filter(w => w.lesson !== 'W' && ls.includes(w.lesson as number)), ladder: false };
  }
  return { id, title: id, words: [], ladder: false };
}

export const steps = (d: Deck) => chunk(d.words, state.size);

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

export function pinyinOptions(w: Word): string[] {
  const syls = w.ps[0].map(p => { const s = parseMarked(p); return [s.base, s.tone] as [string, number]; });
  const render = (v: [string, number][]) => v.map(([b, t]) => markSyl(b, t)).join('');
  const correct = w.ps[0].join('');
  const opts = new Set([correct, ...toneVariants(syls, 3).map(render)]);
  for (const x of lookalikes(w, 3)) if (opts.size < 4) opts.add(x.ps[0].join(''));
  return shuffleWith([...opts].slice(0, 4));
}

// ---------------------------------------------------------------- exercises
let seq = 0;
const k = (s: string) => `hf:${s}#${++seq}`;
export const TRACE_OF: Partial<Record<ExKind, Trace>> = { 'meaning-choice': 'R', 'word-choice': 'P', 'pinyin-choice': 'T', 'pinyin-type': 'T', 'listen-choice': 'A' };

export function hafalExercise(w: Word, kind: ExKind): Exercise {
  const base = { itemId: w.id, word: w, trace: TRACE_OF[kind] ?? 'R' } as const;
  switch (kind) {
    case 'meaning-choice': return { ...base, key: k(`mc:${w.id}`), kind, options: shuffleWith([w.arti, ...lookalikes(w).map(x => x.arti)]), answer: w.arti };
    case 'word-choice': return { ...base, key: k(`wc:${w.id}`), kind, options: shuffleWith([w.f[0], ...lookalikes(w).map(x => x.f[0])]), answer: w.f[0] };
    case 'listen-choice': return { ...base, key: k(`lc:${w.id}`), kind, options: shuffleWith([w.f[0], ...lookalikes(w).map(x => x.f[0])]), answer: w.f[0] };
    case 'pinyin-choice': return { ...base, key: k(`pc:${w.id}`), kind, options: pinyinOptions(w), answer: w.ps[0].join('') };
    default: return { ...base, key: k(`py:${w.id}`), kind: 'pinyin-type', trace: 'T', answer: w.py[0] };
  }
}

const pick = <T,>(xs: [T, number][]): T => { const tot = xs.reduce((a, x) => a + x[1], 0); let r = Math.random() * tot; for (const [v, wt] of xs) { r -= wt; if (r <= 0) return v; } return xs[0][0]; };
const audioOk = () => speechAvailable();
/** Pinyin typing is skipped for long phrases, which are hard to type and better tested by meaning. */
const typable = (w: Word) => w.ps[0].length <= 3;

/** Stage 0 = recognise, stage 1 = recall, 'mix' = one question in a review or exam. */
export function stageKind(w: Word, stage: 0 | 1 | 'mix'): ExKind {
  if (stage === 0) return pick<ExKind>([['meaning-choice', 6], ['pinyin-choice', 2], ['listen-choice', audioOk() ? 2 : 0]]);
  if (stage === 1) return pick<ExKind>([['word-choice', 5], ['pinyin-type', typable(w) ? 4 : 0], ['pinyin-choice', typable(w) ? 0 : 3]]);
  return pick<ExKind>([['word-choice', 4], ['meaning-choice', 3], ['pinyin-type', typable(w) ? 2 : 0], ['listen-choice', audioOk() ? 1 : 0]]);
}
