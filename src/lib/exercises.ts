// Exercise generation. Each exercise trains one SRS item/trace; the view grades it and reports back.
import { content } from './content';
import { progress, traceKey } from './srs';
import type { Grammar, GrammarDrill, Sentence, Text, Tok, Trace, Word } from './types';

export type ExKind =
  // Kata
  | 'meaning-choice' | 'meaning-type' | 'word-choice' | 'pinyin-choice' | 'sound-choice' | 'hanzi-tiles' | 'hanzi-type' | 'homophone' | 'pinyin-type' | 'classifier' | 'stroke'
  // Bunyi
  | 'tone-tap' | 'minimal-pair' | 'listen-choice' | 'dictation' | 'shadowing' | 'listening'
  // Kalimat
  | 'reorder' | 'fill' | 'correct' | 'transform' | 'pattern-choice' | 'translate-zh' | 'translate-id'
  // Teks
  | 'reading' | 'dialog';

export const EX_LABEL: Record<ExKind, string> = {
  'meaning-choice': 'Hanzi → arti', 'meaning-type': 'Hanzi → arti', 'word-choice': 'Arti → kata', 'pinyin-choice': 'Hanzi → pinyin', 'sound-choice': 'Pinyin → kata', 'hanzi-tiles': 'Arti → hanzi', 'hanzi-type': 'Arti → hanzi',
  homophone: 'Pinyin → hanzi', 'pinyin-type': 'Hanzi → pinyin bernada', classifier: 'Pasangan kata satuan', stroke: 'Tulis goresan',
  'tone-tap': 'Kenali nada', 'minimal-pair': 'Pasangan minimal', 'listen-choice': 'Dengar → kata', dictation: 'Dikte', shadowing: 'Shadowing',
  listening: 'Pemahaman dengar', reorder: 'Susun ulang kalimat', fill: 'Isi titik-titik', correct: 'Koreksi kesalahan',
  transform: 'Ubah kalimat', 'pattern-choice': 'Pilih pola', 'translate-zh': 'Terjemahkan ke Mandarin', 'translate-id': 'Terjemahkan ke Indonesia',
  reading: 'Pemahaman bacaan', dialog: 'Lengkapi dialog',
};

export const EX_FAMILY: Record<ExKind, 'kata' | 'bunyi' | 'kalimat' | 'teks'> = {
  'meaning-choice': 'kata', 'meaning-type': 'kata', 'word-choice': 'kata', 'pinyin-choice': 'kata', 'sound-choice': 'kata', 'hanzi-tiles': 'kata', 'hanzi-type': 'kata', homophone: 'kata', 'pinyin-type': 'kata', classifier: 'kata', stroke: 'kata',
  'tone-tap': 'bunyi', 'minimal-pair': 'bunyi', 'listen-choice': 'bunyi', dictation: 'bunyi', shadowing: 'bunyi', listening: 'bunyi',
  reorder: 'kalimat', fill: 'kalimat', correct: 'kalimat', transform: 'kalimat', 'pattern-choice': 'kalimat', 'translate-zh': 'kalimat', 'translate-id': 'kalimat',
  reading: 'teks', dialog: 'teks',
};

/** Rough seconds per exercise, used to fill timed sessions. */
export const EX_SECONDS: Record<ExKind, number> = {
  'meaning-choice': 7, 'meaning-type': 12, 'word-choice': 8, 'pinyin-choice': 8, 'sound-choice': 8, 'hanzi-tiles': 12, 'hanzi-type': 15, homophone: 9, 'pinyin-type': 14, classifier: 10, stroke: 30,
  'tone-tap': 10, 'minimal-pair': 8, 'listen-choice': 9, dictation: 30, shadowing: 20, listening: 60,
  reorder: 22, fill: 15, correct: 25, transform: 25, 'pattern-choice': 12, 'translate-zh': 35, 'translate-id': 25, reading: 120, dialog: 30,
};

export type Exercise = {
  key: string;
  kind: ExKind;
  itemId: string; // word id, grammar id, `c:字`, or text id
  trace: Trace | 'G' | 'X'; // X = no SRS update (text-level)
  word?: Word;
  sentence?: Sentence;
  grammar?: Grammar;
  drill?: GrammarDrill;
  text?: Text;
  lineIndex?: number;
  options?: string[]; // choice / tiles
  answer: string | string[]; // canonical answer(s)
  prompt?: string;
  blank?: number; // token index blanked (fill)
  pairs?: { py: string; ids: string[] }[]; // minimal-pair groups
  ch?: string; // stroke character
  related?: string[]; // word/grammar ids for feedback links
  lenientTone?: boolean; // pinyin graded on letters only (Hafal "tanpa nada")
};

// ---------- helpers ----------
export const rand = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export function shuffle<T>(a: T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
const lessonNum = (w: Word) => (w.lesson === 'W' ? 99 : w.lesson);
let seq = 0;
const key = (k: string) => `${k}#${++seq}`;

function knownLesson() {
  const s = progress();
  let max = 0;
  for (const id of s.words.keys()) { const w = content().wordById.get(id); if (w && w.lesson !== 'W') max = Math.max(max, w.lesson); }
  return max;
}

/** Distractor words of the same class from nearby lessons, excluding same meaning/form. */
export function distractors(w: Word, n = 3, by: 'arti' | 'form' = 'arti'): Word[] {
  const all = content().words.filter(x => x.id !== w.id && x.lesson !== 'W' && x.arti !== w.arti && x.f[0] !== w.f[0]);
  const near = all.filter(x => Math.abs(lessonNum(x) - lessonNum(w)) <= 2);
  const sameCls = near.filter(x => x.cls === w.cls && (by === 'form' ? [...x.f[0]].length === [...w.f[0]].length : true));
  const pool = shuffle(sameCls.length >= n ? sameCls : near.length >= n ? near : all);
  const out: Word[] = [];
  for (const x of pool) { if (out.length >= n) break; if (!out.some(o => o.arti === x.arti || o.f[0] === x.f[0])) out.push(x); }
  return out;
}

export function sentencesFor(wordId: string, maxLesson = 99): Sentence[] {
  return content().sentences.filter(s => s.lesson <= maxLesson && s.tokens.some(t => t.w === wordId && !t.mo));
}

// ---------- word exercises ----------
export function wordExercise(w: Word, trace: Trace, step = 0): Exercise {
  const base = { itemId: w.id, trace, word: w } as const;
  const isSyllabic = w.cls !== 'frasa' && w.cls !== 'sapaan';
  switch (trace) {
    case 'R':
      if (step < 1) {
        const opts = shuffle([w.arti, ...distractors(w).map(d => d.arti)]);
        return { ...base, key: key(`mc:${w.id}`), kind: 'meaning-choice', options: opts, answer: w.arti };
      }
      if (w.m?.length && Math.random() < 0.35) return classifierEx(w) ?? { ...base, key: key(`mt:${w.id}`), kind: 'meaning-type', answer: w.arti };
      return { ...base, key: key(`mt:${w.id}`), kind: 'meaning-type', answer: w.arti };
    case 'P': {
      const homos = content().phonetics.homophones.find(h => h.ids.includes(w.id));
      if (homos && Math.random() < 0.5) {
        const others = homos.ids.filter(i => i !== w.id).map(i => content().wordById.get(i)!).filter(Boolean);
        const extra = distractors(w, Math.max(0, 3 - others.length), 'form');
        const opts = [...new Set([w.f[0], ...others.map(o => o.f[0]), ...extra.map(e => e.f[0])])].slice(0, 4);
        if (opts.length >= 2) return { ...base, key: key(`ho:${w.id}`), kind: 'homophone', options: shuffle(opts), answer: w.f[0], related: homos.ids };
      }
      if (step < 2) {
        const chars = [...w.f[0]];
        const pool = new Set(chars);
        for (const d of distractors(w, 4, 'form')) for (const c of d.f[0]) if (pool.size < chars.length + 4) pool.add(c);
        return { ...base, key: key(`ht:${w.id}`), kind: 'hanzi-tiles', options: shuffle([...pool]), answer: w.f };
      }
      return { ...base, key: key(`hy:${w.id}`), kind: 'hanzi-type', answer: w.f };
    }
    case 'A': {
      if (step >= 2 && sentencesFor(w.id, knownLesson()).length && Math.random() < 0.3) {
        const s = rand(sentencesFor(w.id, knownLesson()));
        return { ...base, key: key(`di:${s.id}`), kind: 'dictation', sentence: s, answer: s.zh };
      }
      const opts = shuffle([w, ...distractors(w, 3, 'form')]).map(x => x.f[0]);
      return { ...base, key: key(`lc:${w.id}`), kind: 'listen-choice', options: opts, answer: w.f[0] };
    }
    case 'T': {
      const mp = content().phonetics.minimalPairs.find(m => m.groups.some(g => g.ids.includes(w.id)));
      if (mp && Math.random() < 0.3) return { ...base, key: key(`mp:${w.id}`), kind: 'minimal-pair', pairs: mp.groups, answer: mp.groups.find(g => g.ids.includes(w.id))!.py };
      if (isSyllabic && Math.random() < 0.35) return { ...base, key: key(`tt:${w.id}`), kind: 'tone-tap', answer: w.tones[0].map(String) };
      return { ...base, key: key(`py:${w.id}`), kind: 'pinyin-type', answer: w.py[0] };
    }
    case 'W':
      return { ...base, key: key(`st:${w.id}`), kind: 'stroke', ch: [...w.f[0]][0], answer: [...w.f[0]][0] };
  }
}

export function classifierEx(w: Word): Exercise | null {
  if (!w.m?.length) return null;
  return { key: key(`cl:${w.id}`), kind: 'classifier', itemId: w.id, trace: 'R', word: w, answer: w.m };
}

export function strokeExercise(ch: string): Exercise {
  const w = content().words.find(x => x.f[0] === ch) ?? content().words.find(x => x.f.some(f => f.includes(ch)));
  return { key: key(`st:${ch}`), kind: 'stroke', itemId: `c:${ch}`, trace: 'W', word: w, ch, answer: ch };
}

// ---------- sentence exercises ----------
const contentToks = (s: Sentence) => s.tokens.filter(t => !t.p);

export function reorderEx(s: Sentence, itemId: string, trace: Trace | 'G' = 'G'): Exercise {
  const toks = contentToks(s).map(t => t.t);
  return { key: key(`ro:${s.id}`), kind: 'reorder', itemId, trace, sentence: s, options: shuffle(toks), answer: s.zh };
}

/** Blank one token. Prefer the target word, else a grammar particle, else a content word. */
export function fillEx(s: Sentence, wordId?: string): Exercise | null {
  let idx = s.tokens.findIndex(t => wordId && t.w === wordId && !t.mo);
  if (idx < 0) idx = s.tokens.findIndex(t => ['的', '得', '了', '吧', '嗎', '呢', '都', '也', '在', '有', '會', '可以', '要'].includes(t.t));
  // otherwise a content word that the context really determines (not a pronoun, name or number)
  if (idx < 0) idx = s.tokens.findIndex(t => { const w = t.w ? content().wordById.get(t.w) : undefined; return !!w && !t.n && !t.mo && !['pron', 'num', 'nama'].includes(w.cls) && [...t.t].length <= 2; });
  if (idx < 0) return null;
  const t = s.tokens[idx];
  return { key: key(`fi:${s.id}`), kind: 'fill', itemId: t.w ?? s.id, trace: t.w ? 'P' : 'X', sentence: s, blank: idx, answer: t.t, word: t.w ? content().wordById.get(t.w) : undefined };
}

export function translateZhEx(s: Sentence, itemId: string, trace: Trace | 'G' = 'G'): Exercise {
  return { key: key(`tz:${s.id}`), kind: 'translate-zh', itemId, trace, sentence: s, options: shuffle(contentToks(s).map(t => t.t)), answer: s.zh };
}

export function translateIdEx(s: Sentence, itemId: string, trace: Trace | 'G' = 'R'): Exercise {
  return { key: key(`ti:${s.id}`), kind: 'translate-id', itemId, trace, sentence: s, answer: s.tr };
}

export function dictationEx(s: Sentence, itemId: string, trace: Trace | 'G' = 'A'): Exercise {
  return { key: key(`di:${s.id}`), kind: 'dictation', itemId, trace, sentence: s, answer: s.zh };
}

export function shadowEx(s: Sentence, itemId: string): Exercise {
  return { key: key(`sh:${s.id}`), kind: 'shadowing', itemId, trace: 'A', sentence: s, answer: s.zh };
}

// ---------- grammar exercises ----------
export function grammarExercise(g: Grammar): Exercise {
  const choices: Exercise[] = [];
  for (const d of g.drill) {
    if (d.type === 'susun') choices.push({ key: key(`gs:${g.id}`), kind: 'reorder', itemId: g.id, trace: 'G', grammar: g, drill: d, options: shuffle(d.kata.filter(k => k !== '，')), answer: d.jawab });
    if (d.type === 'isi') choices.push(d.pilihan
      ? { key: key(`gp:${g.id}`), kind: 'pattern-choice', itemId: g.id, trace: 'G', grammar: g, drill: d, options: shuffle(d.pilihan), answer: d.jawab, prompt: d.soal }
      : { key: key(`gf:${g.id}`), kind: 'transform', itemId: g.id, trace: 'G', grammar: g, drill: d, answer: d.jawab, prompt: d.soal });
    if (d.type === 'ubah') choices.push({ key: key(`gu:${g.id}`), kind: 'transform', itemId: g.id, trace: 'G', grammar: g, drill: d, answer: d.jawab, prompt: d.soal });
    if (d.type === 'koreksi') choices.push({ key: key(`gk:${g.id}`), kind: 'correct', itemId: g.id, trace: 'G', grammar: g, drill: d, answer: d.jawab, prompt: d.soal });
  }
  for (const k of g.kesalahan ?? []) if (!/[A-Za-z(]/.test(k.salah)) {
    choices.push({ key: key(`gk:${g.id}`), kind: 'correct', itemId: g.id, trace: 'G', grammar: g, answer: k.benar.split(' / '), prompt: k.salah, related: [g.id] });
  }
  const ss = content().sentences.filter(s => s.src === `g:${g.id}`);
  if (ss.length) {
    const s = rand(ss);
    choices.push(rand([reorderEx(s, g.id), translateZhEx(s, g.id)]));
  }
  const ex = rand(choices);
  return { ...ex, grammar: g, related: [g.id] };
}

// ---------- text exercises ----------
export function dialogEx(text: Text): Exercise | null {
  const lines = text.lines.map((l, i) => ({ l, i })).filter(x => x.l.s && [...x.l.zh].length >= 4 && [...x.l.zh].length <= 24 && x.l.tokens.filter(t => !t.p).length >= 3);
  if (!lines.length) return null;
  const { l, i } = rand(lines.slice(1).length ? lines.slice(1) : lines);
  const toks = l.tokens.filter((t: Tok) => !t.p).map(t => t.t);
  return { key: key(`dl:${text.id}:${i}`), kind: 'dialog', itemId: text.id, trace: 'X', text, lineIndex: i, options: shuffle(toks), answer: l.zh };
}

export function readingEx(text: Text): Exercise {
  return { key: key(`rd:${text.id}`), kind: 'reading', itemId: text.id, trace: 'X', text, answer: '' };
}

export function listeningEx(text: Text): Exercise {
  return { key: key(`li:${text.id}`), kind: 'listening', itemId: text.id, trace: 'X', text, answer: '' };
}

export function hasTrace(itemId: string, t: string) {
  return progress().traces.has(traceKey(itemId, t));
}
