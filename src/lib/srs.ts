import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';
import { useSyncExternalStore } from 'react';
import { db, type StoredCard, type TraceRow, type WordRow, type ErrorRow } from './db';
import type { ErrorKind, Mastery, Trace, Word } from './types';

export { Rating };
const f = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9 }));
const DAY = 86400e3;
export const MASTERED_DAYS = 21;

const toStored = (c: Card): StoredCard => ({
  due: c.due.getTime(), stability: c.stability, difficulty: c.difficulty, elapsed_days: c.elapsed_days,
  scheduled_days: c.scheduled_days, learning_steps: c.learning_steps, reps: c.reps, lapses: c.lapses,
  state: c.state, last_review: c.last_review?.getTime(),
});
const toCard = (s: StoredCard): Card => ({
  ...s, due: new Date(s.due), last_review: s.last_review ? new Date(s.last_review) : undefined,
} as Card);

export const traceKey = (itemId: string, trace: string) => `${itemId}|${trace}`;
export const charItem = (ch: string) => `c:${ch}`;
export const WORD_TRACES: Trace[] = ['R', 'P', 'A', 'T'];

// ---------- in-memory progress store (mirrors IndexedDB) ----------
type Store = { traces: Map<string, TraceRow>; words: Map<string, WordRow>; errors: ErrorRow[]; version: number; ready: boolean };
let store: Store = { traces: new Map(), words: new Map(), errors: [], version: 0, ready: false };
const listeners = new Set<() => void>();
function bump() { store = { ...store, version: store.version + 1 }; listeners.forEach(l => l()); }

export async function initProgress() {
  try {
    const [traces, words, errors] = await Promise.all([db.traces.toArray(), db.words.toArray(), db.errors.where('at').above(Date.now() - 60 * DAY).toArray()]);
    store.traces = new Map(traces.map(t => [t.key, t]));
    store.words = new Map(words.map(w => [w.wordId, w]));
    store.errors = errors.filter(e => !e.resolved);
  } catch { /* private mode etc. */ }
  store.ready = true;
  bump();
}

export function useProgress(): Store {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => store);
}
export const progress = () => store;

// ---------- introduce / review ----------
export async function introduceWord(w: Word, opts: { writing?: string[] } = {}) {
  const now = Date.now();
  if (!store.words.has(w.id)) {
    const row: WordRow = { wordId: w.id, introducedAt: now, lookups: 0, step: 0 };
    store.words.set(w.id, row);
    await db.words.put(row);
  }
  const rows: TraceRow[] = [];
  for (const t of WORD_TRACES) {
    const key = traceKey(w.id, t);
    if (store.traces.has(key)) continue;
    const row: TraceRow = { key, itemId: w.id, trace: t, card: toStored(createEmptyCard(new Date(now))), toneStreak: 0, updatedAt: now };
    rows.push(row);
  }
  for (const ch of opts.writing ?? []) {
    const key = traceKey(charItem(ch), 'W');
    if (store.traces.has(key)) continue;
    rows.push({ key, itemId: charItem(ch), trace: 'W', card: toStored(createEmptyCard(new Date(now))), updatedAt: now });
  }
  for (const r of rows) store.traces.set(r.key, r);
  if (rows.length) await db.traces.bulkPut(rows);
  bump();
}

export async function ensureGrammar(gid: string) {
  const key = traceKey(gid, 'G');
  if (store.traces.has(key)) return;
  const row: TraceRow = { key, itemId: gid, trace: 'G', card: toStored(createEmptyCard(new Date())), updatedAt: Date.now() };
  store.traces.set(key, row);
  await db.traces.put(row);
  bump();
}

/** Record an answer for one trace. Creates the card if missing. */
export async function review(itemId: string, trace: Trace | 'G', rating: Grade, meta: { ex: string; correct: boolean; toneOk?: boolean; ms?: number }) {
  const now = new Date();
  const key = traceKey(itemId, trace);
  let row = store.traces.get(key);
  if (!row) row = { key, itemId, trace, card: toStored(createEmptyCard(now)), toneStreak: 0, updatedAt: now.getTime() };
  const next = f.next(toCard(row.card), now, rating).card;
  let toneStreak = row.toneStreak ?? 0;
  if (trace === 'T' || meta.toneOk !== undefined) toneStreak = (meta.toneOk ?? meta.correct) ? toneStreak + 1 : 0;
  const updated: TraceRow = { ...row, card: toStored(next), toneStreak, updatedAt: now.getTime() };
  store.traces.set(key, updated);
  await db.traces.put(updated);
  await db.reviews.add({ itemId, trace, rating, correct: meta.correct, ex: meta.ex, at: now.getTime(), ms: meta.ms });
  const w = store.words.get(itemId);
  if (w) {
    const step = meta.correct ? Math.min(3, w.step + (rating >= Rating.Good ? 1 : 0)) : Math.max(0, w.step - 1);
    if (step !== w.step) { const nw = { ...w, step }; store.words.set(itemId, nw); await db.words.put(nw); }
  }
  bump();
}

/** Mark a set of words as already known (placement test / "sudah tahu"). */
export async function markKnown(words: Word[], strength: 'kuat' | 'sedang' = 'kuat') {
  const now = new Date();
  const rows: TraceRow[] = [];
  const wrows: WordRow[] = [];
  for (const w of words) {
    if (!store.words.has(w.id)) { const wr = { wordId: w.id, introducedAt: now.getTime(), lookups: 0, step: strength === 'kuat' ? 2 : 1 }; store.words.set(w.id, wr); wrows.push(wr); }
    for (const t of WORD_TRACES) {
      const key = traceKey(w.id, t);
      if (store.traces.has(key) && store.traces.get(key)!.card.reps > 0) continue;
      let c = createEmptyCard(now);
      c = f.next(c, now, strength === 'kuat' ? Rating.Easy : Rating.Good).card;
      const row: TraceRow = { key, itemId: w.id, trace: t, card: toStored(c), toneStreak: strength === 'kuat' ? 1 : 0, updatedAt: now.getTime() };
      store.traces.set(key, row); rows.push(row);
    }
  }
  await db.transaction('rw', db.traces, db.words, async () => { await db.traces.bulkPut(rows); await db.words.bulkPut(wrows); });
  bump();
}

/** Tapping a word in a text is a light "forgot" signal: pull the meaning review closer. */
export async function recordLookup(wordId: string) {
  const now = Date.now();
  const w = store.words.get(wordId);
  if (w) { const nw = { ...w, lookups: w.lookups + 1, lastLookup: now }; store.words.set(wordId, nw); await db.words.put(nw); }
  const r = store.traces.get(traceKey(wordId, 'R'));
  if (r && r.card.reps > 0 && r.card.due > now + DAY / 2) {
    const nr = { ...r, card: { ...r.card, due: now + DAY / 2 }, updatedAt: now };
    store.traces.set(r.key, nr); await db.traces.put(nr);
  }
  bump();
}

export async function logError(kind: ErrorKind, itemId: string, detail?: string) {
  const row: ErrorRow = { kind, itemId, detail, at: Date.now() };
  const id = await db.errors.add(row);
  store.errors = [...store.errors, { ...row, id }];
  bump();
}

export async function resolveErrors(itemId: string) {
  const ids = store.errors.filter(e => e.itemId === itemId).map(e => e.id!);
  if (!ids.length) return;
  await db.errors.bulkUpdate(ids.map(id => ({ key: id, changes: { resolved: true } })));
  store.errors = store.errors.filter(e => e.itemId !== itemId);
  bump();
}

// ---------- derived state ----------
export function retrievability(row: TraceRow, at = new Date()) {
  if (row.card.reps === 0) return 0;
  return f.get_retrievability(toCard(row.card), at, false) as number;
}

export function wordTraces(wordId: string) {
  return WORD_TRACES.map(t => store.traces.get(traceKey(wordId, t)));
}

export function mastery(wordId: string): Mastery {
  const rows = wordTraces(wordId);
  if (!store.words.has(wordId) || rows.every(r => !r || r.card.reps === 0)) return 'baru';
  const strong = (t: Trace) => { const r = store.traces.get(traceKey(wordId, t)); return !!r && r.card.stability >= MASTERED_DAYS && r.card.lapses >= 0; };
  const tone = store.traces.get(traceKey(wordId, 'T'));
  if (strong('R') && strong('P') && strong('T') && (tone?.toneStreak ?? 0) >= 3) return 'dikuasai';
  return 'sedang';
}

/** 0..1 strength of a trace for the meter on word cards. */
export function traceStrength(itemId: string, t: Trace | 'G') {
  const r = store.traces.get(traceKey(itemId, t));
  if (!r || r.card.reps === 0) return 0;
  return Math.max(0.05, Math.min(1, r.card.stability / MASTERED_DAYS)) * (0.4 + 0.6 * retrievability(r));
}

export function dueRows(now = Date.now()) {
  const at = new Date(now);
  return [...store.traces.values()]
    .filter(r => r.card.reps > 0 && r.card.due <= now)
    .sort((a, b) => retrievability(a, at) - retrievability(b, at));
}

/** Rows introduced but never reviewed (learning queue). */
export function unseenRows() {
  return [...store.traces.values()].filter(r => r.card.reps === 0);
}

export function dueWordIds(now = Date.now()) {
  return [...new Set(dueRows(now).filter(r => r.trace !== 'G' && !r.itemId.startsWith('c:')).map(r => r.itemId))];
}

export function forecastDue(days: number) {
  const out = Array(days).fill(0) as number[];
  const start = new Date(); start.setHours(0, 0, 0, 0);
  for (const r of store.traces.values()) {
    if (r.card.reps === 0) continue;
    const d = Math.floor((r.card.due - start.getTime()) / DAY);
    out[Math.max(0, Math.min(days - 1, d))]++;
  }
  return out;
}

export function introducedToday() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  return [...store.words.values()].filter(w => w.introducedAt >= start.getTime()).length;
}
