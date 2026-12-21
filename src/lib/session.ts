// Session composer: fills a timed session with due reviews, weak spots, new words, a text and a pattern.
import { content, loadText } from './content';
import {
  classifierEx, dialogEx, EX_SECONDS, grammarExercise, readingEx, rand, sentencesFor, shuffle, strokeExercise,
  translateIdEx, wordExercise, fillEx, reorderEx, type Exercise,
} from './exercises';
import { dueRows, introducedToday, mastery, progress, retrievability, traceKey, unseenRows } from './srs';
import { getSettings } from './settings';
import type { ErrorKind, Text, TextMeta, Trace, Word } from './types';

export type SessionItem = Exercise | { key: string; kind: 'intro'; itemId: string; word: Word; trace: 'X'; answer: ''; noStrokes?: boolean };
export type Mode = 'today' | 'quick' | 'weak' | 'vocab' | 'grammar' | 'mix' | 'lesson-check';

const SHARES: Record<number, { due: number; weak: number; neu: number; maxNew: number; read: number; gram: number }> = {
  5: { due: 0.6, weak: 0.2, neu: 0.2, maxNew: 3, read: 0, gram: 0 },
  10: { due: 0.45, weak: 0.2, neu: 0.15, maxNew: 5, read: 0.2, gram: 0 },
  15: { due: 0.35, weak: 0.2, neu: 0.15, maxNew: 7, read: 0.2, gram: 0.1 },
};
export const BACKLOG_LIMIT = 80;

const secs = (e: SessionItem) => (e.kind === 'intro' ? 15 : EX_SECONDS[e.kind]);

/** Words the learner should meet next: class lesson first, then the learning path. */
export function nextNewWords(n: number, lesson?: number): Word[] {
  const s = getSettings();
  const p = progress();
  const pool = content().words.filter(w => w.lesson !== 'W' && !p.words.has(w.id));
  const target = lesson ?? (s.classLesson !== undefined && (s.classUntil ?? 0) > Date.now() ? s.classLesson : undefined);
  const ordered = [...pool].sort((a, b) => {
    const la = a.lesson as number, lb = b.lesson as number;
    if (target !== undefined) { const ta = la === target ? 0 : 1, tb = lb === target ? 0 : 1; if (ta !== tb) return ta - tb; }
    return la - lb;
  });
  // skip pure phrase entries whose parts are not yet known, keep order otherwise
  return ordered.slice(0, n);
}

function writingChars(w: Word): string[] {
  const chars = content().chars;
  return [...new Set([...w.f[0]].filter(c => chars[c]?.w !== undefined && (chars[c].w as number) <= (w.lesson as number)))];
}
export { writingChars };

function exerciseForRow(itemId: string, trace: Trace | 'G'): Exercise | null {
  const c = content();
  if (trace === 'G') { const g = c.grammarById.get(itemId); return g ? grammarExercise(g) : null; }
  if (itemId.startsWith('c:')) return strokeExercise(itemId.slice(2));
  const w = c.wordById.get(itemId);
  if (!w) return null;
  return wordExercise(w, trace as Trace, progress().words.get(itemId)?.step ?? 0);
}

const ERROR_TRACE: Record<ErrorKind, Trace | 'G'> = { nada: 'T', hanzi: 'P', homofon: 'P', classifier: 'R', urutan: 'G', pola: 'G', arti: 'R' };

export function weakExercises(limit: number): Exercise[] {
  const errs = [...progress().errors].sort((a, b) => b.at - a.at);
  const perKind = new Map<string, number>();
  const out: Exercise[] = [];
  const seen = new Set<string>();
  for (const e of errs) {
    if (out.length >= limit) break;
    if ((perKind.get(e.kind) ?? 0) >= 3 || seen.has(e.itemId + e.kind)) continue;
    perKind.set(e.kind, (perKind.get(e.kind) ?? 0) + 1);
    seen.add(e.itemId + e.kind);
    const w = content().wordById.get(e.itemId);
    let ex: Exercise | null = null;
    if (e.kind === 'classifier' && w) ex = classifierEx(w);
    else if (e.kind === 'urutan' && w) { const s = sentencesFor(w.id); ex = s.length ? reorderEx(rand(s), w.id, 'P') : null; }
    if (!ex) ex = exerciseForRow(e.itemId, ERROR_TRACE[e.kind] === 'G' && w ? 'P' : ERROR_TRACE[e.kind]);
    if (ex) out.push(ex);
  }
  return out;
}

/** Share of a text's tokens the learner can read now (introduced and likely remembered). */
export function readability(text: { lines: { tokens: { w?: string; p?: 1; n?: 1 }[] }[] } | null, meta?: TextMeta): number {
  const p = progress();
  if (!text) {
    // estimate from lesson only
    if (!meta) return 0;
    const known = [...p.words.keys()].filter(id => { const w = content().wordById.get(id); return w && w.lesson !== 'W' && w.lesson <= meta.lesson; }).length;
    const total = content().words.filter(w => w.lesson !== 'W' && w.lesson <= meta.lesson).length;
    return total ? known / total : 0;
  }
  let n = 0, k = 0;
  const now = new Date();
  for (const l of text.lines) for (const t of l.tokens) {
    if (t.p || t.n || !t.w) continue;
    n++;
    const r = p.traces.get(traceKey(t.w, 'R'));
    if (mastery(t.w) === 'dikuasai' || (r && r.card.reps > 0 && retrievability(r, now) >= 0.7)) k++;
  }
  return n ? k / n : 0;
}

export async function pickText(opts: { maxLesson?: number; exclude?: Set<string> } = {}): Promise<Text | null> {
  const c = content();
  const p = progress();
  const maxL = opts.maxLesson ?? Math.max(0, ...[...p.words.keys()].map(id => { const w = c.wordById.get(id); return w && w.lesson !== 'W' ? w.lesson : 0; }));
  const candidates = c.texts.filter(t => t.lesson <= maxL && t.level <= 2 && !opts.exclude?.has(t.id));
  if (!candidates.length) return null;
  const scored = await Promise.all(shuffle(candidates).slice(0, 12).map(async m => {
    const t = await loadText(m.id);
    const due = new Set(dueRows().map(r => r.itemId));
    const dueHits = t.lines.flatMap(l => l.tokens).filter(tk => tk.w && due.has(tk.w)).length;
    return { t, score: readability(t) * 2 + Math.min(1, dueHits / 5) };
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.t ?? null;
}

/** Spread items so no two consecutive share a kind and no item repeats within 4. */
export function interleave<T extends { kind: string; itemId: string }>(items: T[]): T[] {
  const rest = items.slice();
  const out: T[] = [];
  while (rest.length) {
    const last = out[out.length - 1];
    const recent = new Set(out.slice(-4).map(x => x.itemId));
    let i = rest.findIndex(x => x.kind !== last?.kind && !recent.has(x.itemId));
    if (i < 0) i = rest.findIndex(x => x.kind !== last?.kind);
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  // an intro must come before the first exercise on the same word
  for (let i = 0; i < out.length; i++) if (out[i].kind === 'intro') {
    const j = out.findIndex((x, k) => k < i && x.itemId === out[i].itemId);
    if (j >= 0) { const [it] = out.splice(i, 1); out.splice(j, 0, it); }
  }
  return out;
}

export type SessionPlan = { items: SessionItem[]; text?: Text | null; seconds: number; dueTotal: number };

export async function composeSession(minutes: 5 | 10 | 15, mode: Mode = 'today', opts: { lessons?: number[] } = {}): Promise<SessionPlan> {
  const budget = minutes * 60;
  const share = SHARES[minutes];
  const due = dueRows();
  const items: SessionItem[] = [];
  let used = 0;
  const push = (e: SessionItem | null) => { if (!e) return false; items.push(e); used += secs(e); return true; };
  const within = (limit: number, start: number) => used - start < limit;

  if (mode === 'quick') {
    for (const r of due) { if (used >= budget) break; const ex = exerciseForRow(r.itemId, r.trace); if (ex && ['meaning-choice', 'listen-choice', 'homophone', 'minimal-pair', 'hanzi-tiles', 'pattern-choice', 'tone-tap'].includes(ex.kind)) push(ex); else if (ex && r.trace !== 'W') push(wordChoiceFallback(r.itemId) ?? null); }
    return { items: interleave(items), seconds: used, dueTotal: due.length };
  }
  if (mode === 'weak') {
    for (const e of weakExercises(40)) { if (used >= budget) break; push(e); }
    const lowStab = [...progress().traces.values()].filter(r => r.card.reps > 0 && r.card.lapses > 0).sort((a, b) => b.card.lapses - a.card.lapses);
    for (const r of lowStab) { if (used >= budget) break; push(exerciseForRow(r.itemId, r.trace)); }
    return { items: interleave(items), seconds: used, dueTotal: due.length };
  }
  if (mode === 'vocab') {
    const weak = [...progress().traces.values()].filter(r => r.card.reps > 0 && r.trace !== 'G').sort((a, b) => a.card.stability - b.card.stability);
    for (const r of weak) { if (used >= budget) break; push(exerciseForRow(r.itemId, r.trace)); }
    return { items: interleave(items), seconds: used, dueTotal: due.length };
  }
  if (mode === 'grammar') {
    const gs = content().grammar.filter(g => progress().traces.has(traceKey(g.id, 'G')) || (opts.lessons?.includes(g.lesson) ?? false));
    const pool = gs.length ? gs : content().grammar.filter(g => g.lesson <= Math.max(1, getSettings().currentLesson));
    while (used < budget && pool.length) push(grammarExercise(rand(pool)));
    return { items: interleave(items), seconds: used, dueTotal: due.length };
  }
  if (mode === 'mix' || mode === 'lesson-check') {
    const ls = new Set(opts.lessons ?? []);
    const ws = content().words.filter(w => w.lesson !== 'W' && ls.has(w.lesson as number));
    const gs = content().grammar.filter(g => ls.has(g.lesson));
    const traces: Trace[] = ['R', 'P', 'A', 'T'];
    let guard = 0;
    while (used < budget && guard++ < 200 && (ws.length || gs.length)) {
      if (gs.length && Math.random() < 0.3) push(grammarExercise(rand(gs)));
      else if (ws.length) { const w = rand(ws); push(wordExercise(w, rand(traces), 2)); }
    }
    return { items: interleave(items), seconds: used, dueTotal: due.length };
  }

  // ---- today ----
  let start = used;
  const dueBudget = budget * share.due;
  for (const r of due) { if (!within(dueBudget, start)) break; push(exerciseForRow(r.itemId, r.trace)); }
  // introduced-but-never-reviewed traces count as due (e.g. new words from a previous session)
  for (const r of unseenRows()) {
    if (!within(dueBudget, start)) break;
    const step = progress().words.get(r.itemId)?.step ?? 0;
    if (r.trace === 'R' || r.trace === 'P' || (step >= 1 && (r.trace === 'T' || r.trace === 'A'))) push(exerciseForRow(r.itemId, r.trace));
  }

  start = used;
  for (const e of weakExercises(10)) { if (!within(budget * share.weak, start)) break; push(e); }

  const s = getSettings();
  const newAllowed = due.length <= BACKLOG_LIMIT ? Math.max(0, Math.min(share.maxNew, s.newPerDay - introducedToday())) : 0;
  const fresh = nextNewWords(newAllowed);
  for (const w of fresh) {
    push({ key: `in:${w.id}`, kind: 'intro', itemId: w.id, word: w, trace: 'X', answer: '' });
    push(wordExercise(w, 'R', 0));
    // second rung of the ladder later in the same session: produce the hanzi from tiles, or hear it
    push(Math.random() < 0.6 ? wordExercise(w, 'P', 0) : wordExercise(w, 'A', 0));
  }

  let text: Text | null = null;
  if (share.read > 0) {
    text = await pickText();
    if (text) {
      push(readingEx(text));
      const d = dialogEx(text);
      if (d && minutes === 15) push(d);
    }
  }
  if (share.gram > 0) {
    const known = content().grammar.filter(g => progress().traces.has(traceKey(g.id, 'G')));
    const next = content().grammar.find(g => !progress().traces.has(traceKey(g.id, 'G')) && g.lesson <= Math.max(1, s.currentLesson));
    const g = known.length && Math.random() < 0.6 ? rand(known) : next ?? (known.length ? rand(known) : undefined);
    if (g) push(grammarExercise(g));
  }

  // fill remaining time with sentence practice around known words
  let guard = 0;
  while (used < budget * 0.95 && guard++ < 30) {
    const ids = [...progress().words.keys()];
    if (!ids.length) break;
    const w = content().wordById.get(rand(ids));
    if (!w) continue;
    const ss = sentencesFor(w.id, Math.max(...ids.map(id => { const x = content().wordById.get(id); return x && x.lesson !== 'W' ? x.lesson : 0; })));
    if (ss.length) {
      const sen = rand(ss);
      push(rand([fillEx(sen, w.id), translateIdEx(sen, w.id), reorderEx(sen, w.id, 'P')]));
    } else push(wordExercise(w, rand(['R', 'P', 'T'] as Trace[]), progress().words.get(w.id)?.step ?? 0));
  }

  const ordered = interleave(items.filter(i => i.kind !== 'reading'));
  // the reading goes in the middle so the session ends on short items
  const reading = items.find(i => i.kind === 'reading');
  if (reading) ordered.splice(Math.floor(ordered.length / 2), 0, reading);
  return { items: ordered, text, seconds: used, dueTotal: due.length };
}

function wordChoiceFallback(itemId: string): Exercise | null {
  const w = content().wordById.get(itemId);
  return w ? wordExercise(w, 'R', 0) : null;
}

export function sessionTotals() {
  const p = progress();
  const due = dueRows().length;
  let dikuasai = 0, sedang = 0;
  for (const id of p.words.keys()) { const m = mastery(id); if (m === 'dikuasai') dikuasai++; else if (m === 'sedang') sedang++; }
  return { due, dikuasai, sedang, total: content().words.filter(w => w.lesson !== 'W').length };
}
