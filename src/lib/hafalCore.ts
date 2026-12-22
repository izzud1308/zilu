// Pure logic for Hafal Bertahap (step-by-step memorisation). No content, DB or DOM access here,
// so every rule can be unit-tested.

export type StepSize = 5 | 10 | 15 | 20;

/** Split a deck (in book order) into steps of `size` words. A last step of 1–2 words is merged into the previous one. */
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  if (out.length > 1 && out[out.length - 1].length <= 2) {
    const tail = out.pop()!;
    out[out.length - 1] = out[out.length - 1].concat(tail);
  }
  return out;
}

/** Index of the step that contains word number `learned` (0-based count of words already learned). */
export function stepIndex(stepLengths: number[], learned: number) {
  let acc = 0;
  for (let i = 0; i < stepLengths.length; i++) {
    if (learned < acc + stepLengths[i]) return i;
    acc += stepLengths[i];
  }
  return stepLengths.length; // all done
}

/** Words learned rounded down to whole steps (the progress always sits on a step boundary). */
export function wordsBefore(stepLengths: number[], step: number) {
  return stepLengths.slice(0, step).reduce((a, b) => a + b, 0);
}

/** Exam score from which a whole deck counts as learned (same bar as "Cek" on the lesson page). */
export const PASS_SCORE = 0.8;
/** Every word of the deck counts: words left unanswered are wrong. */
export const examPassed = (correct: number, total: number) => total > 0 && correct / total >= PASS_SCORE;

// ---------------------------------------------------------------- group tests ("tes per beberapa langkah")
/**
 * Steps grouped for a combined test every `every` steps: [first, last] step indices, inclusive.
 * A single leftover step joins the previous group (a test of one step adds nothing to its own drill).
 */
export function checkGroups(nSteps: number, every: number): [number, number][] {
  if (every < 2 || nSteps < 2) return [];
  const out: [number, number][] = [];
  for (let a = 0; a < nSteps; a += every) out.push([a, Math.min(nSteps - 1, a + every - 1)]);
  if (out.length > 1 && out[out.length - 1][0] === out[out.length - 1][1]) { const [, b] = out.pop()!; out[out.length - 1][1] = b; }
  if (out.length === 1 && out[0][0] === out[0][1]) return [];
  return out;
}
export const groupEndingAt = (groups: [number, number][], step: number) => groups.find(g => g[1] === step);
/** Query value for a set of steps: "a-b" when contiguous, else "a,b,c". */
export function stepsKey(steps: number[]): string {
  const s = [...new Set(steps)].sort((x, y) => x - y);
  if (!s.length) return '';
  return s.every((v, i) => i === 0 || v === s[i - 1] + 1) && s.length > 1 ? `${s[0]}-${s[s.length - 1]}` : s.join(',');
}
export function parseSteps(key: string): number[] {
  if (/^\d+-\d+$/.test(key)) { const [a, b] = key.split('-').map(Number); return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i); }
  return key.split(',').map(Number).filter(n => Number.isInteger(n) && n >= 0);
}

// ---------------------------------------------------------------- drill queue
// Each word must be answered correctly twice: stage 0 (recognise) then stage 1 (recall).
// A wrong answer resets the word to stage 0 and brings it back a few questions later.

export type DrillState = {
  queue: string[]; // word ids, head = current question
  stage: Record<string, 0 | 1 | 2>;
  misses: Record<string, number>;
  answered: number;
  correct: number;
};

export function newDrill(ids: string[], rnd = Math.random): DrillState {
  return { queue: shuffleWith(ids, rnd), stage: Object.fromEntries(ids.map(id => [id, 0])), misses: Object.fromEntries(ids.map(id => [id, 0])), answered: 0, correct: 0 };
}

export const drillDone = (d: DrillState) => d.queue.length === 0;
export const currentId = (d: DrillState) => d.queue[0];

/** Apply an answer for the word at the head of the queue and return the new state. */
export function answerDrill(d: DrillState, correct: boolean, rnd = Math.random, need: 1 | 2 = 2): DrillState {
  const [id, ...rest] = d.queue;
  if (id === undefined) return d;
  const stage = { ...d.stage };
  const misses = { ...d.misses };
  let queue = rest;
  if (correct) {
    stage[id] = (need === 1 ? 2 : stage[id] + 1) as 0 | 1 | 2;
    if (stage[id] < 2) queue = insertAt(rest, id, 2 + Math.floor(rnd() * 3)); // 2–4 questions later
  } else {
    stage[id] = 0;
    misses[id] = (misses[id] ?? 0) + 1;
    queue = insertAt(rest, id, 2 + Math.floor(rnd() * 2)); // 2–3 questions later
  }
  return { queue, stage, misses, answered: d.answered + 1, correct: d.correct + (correct ? 1 : 0) };
}

/** "Lewati": move the current word to the back without grading it. */
export function skipDrill(d: DrillState): DrillState {
  const [id, ...rest] = d.queue;
  if (id === undefined || !rest.length) return d;
  return { ...d, queue: [...rest, id] };
}

/** "Sudah tahu": the current word counts as learned in this round. */
export function knowDrill(d: DrillState): DrillState {
  const [id, ...rest] = d.queue;
  if (id === undefined) return d;
  return { ...d, queue: rest, stage: { ...d.stage, [id]: 2 } };
}

function insertAt<T>(list: T[], item: T, pos: number) {
  const p = Math.min(list.length, pos);
  return [...list.slice(0, p), item, ...list.slice(p)];
}

// ---------------------------------------------------------------- flashcard review (each card once)
export type Mark = 'hafal' | 'belum';
export type CardReview = { order: string[]; i: number; marks: Record<string, Mark> };

/** A review pass: every card exactly once, in book order or shuffled. */
export function newCardReview(ids: string[], shuffle: boolean, rnd = Math.random): CardReview {
  const uniq = [...new Set(ids)];
  return { order: shuffle ? shuffleWith(uniq, rnd) : uniq, i: 0, marks: {} };
}
export function markCard(s: CardReview, m: Mark): CardReview {
  if (s.i >= s.order.length) return s;
  return { ...s, marks: { ...s.marks, [s.order[s.i]]: m }, i: s.i + 1 };
}
/** "Kembali": go back one card and forget its mark. */
export function undoCard(s: CardReview): CardReview {
  if (s.i === 0) return s;
  const id = s.order[s.i - 1];
  const marks = { ...s.marks };
  delete marks[id];
  return { ...s, i: s.i - 1, marks };
}
export function cardTally(s: CardReview) {
  const ids = Object.keys(s.marks);
  const belum = s.order.filter(id => s.marks[id] === 'belum');
  return { done: ids.length, hafal: ids.length - belum.length, belum, finished: s.i >= s.order.length };
}

// ---------------------------------------------------------------- random review
export type ReviewCandidate = { id: string; wrong: boolean; recall: number /* 0..1, lower = weaker */ };

/**
 * Pick up to `n` words for "ulang acak": words answered wrong earlier come first, then the weakest by recall,
 * then random. The result is shuffled so the order gives nothing away.
 */
export function pickReview(cands: ReviewCandidate[], n = 10, rnd = Math.random): string[] {
  if (cands.length <= n) return shuffleWith(cands.map(c => c.id), rnd);
  const wrong = cands.filter(c => c.wrong);
  const rest = cands.filter(c => !c.wrong).sort((a, b) => a.recall - b.recall);
  const weakShare = Math.ceil(n / 2);
  const picked = [...wrong.slice(0, n)];
  for (const c of rest.slice(0, weakShare)) if (picked.length < n && !picked.includes(c)) picked.push(c);
  const pool = shuffleWith(rest.filter(c => !picked.includes(c)), rnd);
  for (const c of pool) { if (picked.length >= n) break; picked.push(c); }
  return shuffleWith(picked.map(c => c.id), rnd);
}

/** A review with more than 30% wrong suggests repeating the weak step before adding new words. */
export const reviewTooWeak = (answered: number, wrong: number) => answered >= 4 && wrong / answered > 0.3;

// ---------------------------------------------------------------- pinyin tone variants
/** Plausible wrong pinyin: the same syllables with one tone changed. `syls` are [base, tone] pairs. */
export function toneVariants(syls: [string, number][], n = 3, rnd = Math.random): [string, number][][] {
  const out: [string, number][][] = [];
  const seen = new Set([key(syls)]);
  const options: [string, number][][] = [];
  syls.forEach(([, t], i) => {
    for (const nt of [1, 2, 3, 4]) {
      if (nt === t) continue;
      const v = syls.map(s => [...s] as [string, number]);
      v[i][1] = nt;
      options.push(v);
    }
  });
  // two-syllable words: also swap both tones sometimes (e.g. xǐhuān → xìhuǎn)
  if (syls.length === 2 && syls[0][1] !== syls[1][1] && syls[0][1] <= 4 && syls[1][1] <= 4) options.push([[syls[0][0], syls[1][1]], [syls[1][0], syls[0][1]]]);
  for (const v of shuffleWith(options, rnd)) {
    if (out.length >= n) break;
    if (seen.has(key(v))) continue;
    seen.add(key(v));
    out.push(v);
  }
  return out;
}
const key = (s: [string, number][]) => s.map(x => x.join('')).join(' ');

// ---------------------------------------------------------------- helpers
export function shuffleWith<T>(a: T[], rnd = Math.random): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Deterministic RNG for tests. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}
