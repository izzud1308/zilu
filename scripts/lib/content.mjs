// Content loading, segmentation and tokenisation shared by the build and the tests.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { splitPinyin, mark, applySandhi } from './pinyin.mjs';

export const PUNCT = '，。？！、：；「」『』（）《》…—～·．　 ';
export const UNDER_TONE = { 個: 4 }; // neutral in context, underlying tone drives 一 sandhi

export function readTsv(file) {
  const rows = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    rows.push(line.split('\t'));
  }
  return rows;
}

function parseNote(note = '') {
  const out = { measure: [], officialLesson: null, note: [] };
  for (const part of note.split(';').map(s => s.trim()).filter(Boolean)) {
    if (part.startsWith('M:')) out.measure.push(...part.slice(2).split('/'));
    else if (part.startsWith('resmi:')) out.officialLesson = Number(part.slice(6));
    else out.note.push(part);
  }
  return out;
}

/** Load a book: lexicon entries (one per form variant group), names, grammar, texts. */
export function loadBook(root) {
  const book = JSON.parse(fs.readFileSync(path.join(root, 'book.json'), 'utf8'));
  const entries = [];
  const errors = [];
  const ids = new Set();
  for (const L of book.lessons) {
    const dir = path.join(root, 'lessons', `L${String(L.n).padStart(2, '0')}`);
    const rows = readTsv(path.join(dir, 'words.tsv'));
    for (const [zh, py, arti, cls, src, noteRaw] of rows) {
      const forms = zh.split('/');
      const pys = py.split(' / ');
      const syllables = [];
      forms.forEach((f, i) => {
        const p = pys[Math.min(i, pys.length - 1)];
        const s = splitPinyin(p, [...f].length);
        if (!s) errors.push(`pinyin tidak cocok: ${zh} "${py}" (Bab ${L.n})`);
        syllables.push(s || []);
      });
      let id = `${L.n}.${forms[0]}`;
      let k = 2;
      while (ids.has(id)) id = `${L.n}.${forms[0]}#${k++}`;
      ids.add(id);
      const n = parseNote(noteRaw);
      entries.push({
        id, lesson: L.n, forms, pinyin: pys, syl: syllables, arti, cls, src: src.split(''),
        measure: n.measure, officialLesson: n.officialLesson, note: n.note.join('; ') || undefined,
      });
    }
  }
  // instructions (workbook) belong to lesson 1 in strict terms but are never required in texts
  for (const [zh, py, arti, cls, src, noteRaw] of readTsv(path.join(root, 'shared', 'instructions.tsv'))) {
    const s = splitPinyin(py, [...zh].length);
    if (!s) errors.push(`pinyin tidak cocok (instruksi): ${zh}`);
    entries.push({ id: `W.${zh}`, lesson: 'W', forms: [zh], pinyin: [py], syl: [s || []], arti, cls, src: src.split(''), measure: [], note: noteRaw || undefined });
  }
  const names = readTsv(path.join(root, 'shared', 'names.tsv')).map(([zh, py, arti, bab]) => {
    const s = splitPinyin(py, [...zh].length);
    if (!s) errors.push(`pinyin nama tidak cocok: ${zh}`);
    return { zh, py, syl: s || [], arti, lesson: Number(bab) };
  });
  const grammar = [];
  const gdir = path.join(root, 'grammar');
  if (fs.existsSync(gdir)) for (const f of fs.readdirSync(gdir).filter(f => f.endsWith('.yaml')).sort()) {
    grammar.push(...YAML.parse(fs.readFileSync(path.join(gdir, f), 'utf8')));
  }
  const texts = [];
  const tdir = path.join(root, 'texts');
  if (fs.existsSync(tdir)) for (const f of fs.readdirSync(tdir).filter(f => f.endsWith('.yaml')).sort()) {
    const docs = YAML.parseAllDocuments(fs.readFileSync(path.join(tdir, f), 'utf8'));
    for (const d of docs) {
      if (d.errors.length) errors.push(`${f}: ${d.errors[0].message}`);
      const t = d.toJS();
      if (t) { t._file = f; texts.push(t); }
    }
  }
  return { book, entries, names, grammar, texts, errors };
}

/** Index forms → entries, and forms → minimal lesson in which they are known. */
export function buildIndex(entries, names) {
  const byForm = new Map();
  const add = (form, ref) => {
    if (!byForm.has(form)) byForm.set(form, []);
    byForm.get(form).push(ref);
  };
  for (const e of entries) e.forms.forEach((f, i) => add(f, { kind: 'word', e, i }));
  for (const n of names) add(n.zh, { kind: 'name', n });
  let maxLen = 1;
  for (const k of byForm.keys()) maxLen = Math.max(maxLen, [...k].length);
  // morphemes: a single character used on its own inside a split word (喜不喜歡, 唱歌唱得, 游泳游得)
  const morph = new Map();
  for (const e of entries) e.forms.forEach((f, i) => {
    const cs = [...f];
    if (cs.length < 2) return;
    cs.forEach((c, pos) => {
      if (!morph.has(c)) morph.set(c, []);
      morph.get(c).push({ kind: 'morph', e, i, pos });
    });
  });
  return { byForm, maxLen, morph };
}

const lessonOf = (ref) => ref.kind === 'name' ? ref.n.lesson : (ref.e.lesson === 'W' ? 99 : ref.e.lesson);

/**
 * Segment a sentence into tokens with DP: minimise (#unknown chars × 100 + #tokens + penalty for
 * tokens above `maxLesson`). Prefers tokens known by maxLesson; longest words otherwise.
 */
export function segment(sentence, index, maxLesson = 99) {
  const chars = [...sentence];
  const N = chars.length;
  const best = new Array(N + 1).fill(null);
  best[0] = { cost: 0, toks: [] };
  for (let i = 0; i < N; i++) {
    if (!best[i]) continue;
    const ch = chars[i];
    const relax = (j, tok, c) => {
      const cost = best[i].cost + c;
      if (!best[j] || cost < best[j].cost) best[j] = { cost, toks: best[i].toks.concat([tok]) };
    };
    if (PUNCT.includes(ch) || /[0-9A-Za-z.,%:]/.test(ch)) { relax(i + 1, { t: ch, p: true }, 0.01); continue; }
    let any = false;
    for (let len = Math.min(index.maxLen, N - i); len >= 1; len--) {
      const s = chars.slice(i, i + len).join('');
      const refs = index.byForm.get(s);
      if (!refs) continue;
      any = true;
      const known = refs.filter(r => lessonOf(r) <= maxLesson);
      const pick = (known.length ? known : refs).slice().sort((a, b) => lessonOf(a) - lessonOf(b));
      const penalty = known.length ? 0 : 3;
      relax(i + len, { t: s, refs: pick }, 1 + penalty - (len > 1 ? 0.1 * len : 0));
    }
    const singleKnown = (index.byForm.get(ch) || []).some(r => lessonOf(r) <= maxLesson);
    if (!singleKnown && index.morph.has(ch)) {
      const ms = index.morph.get(ch).filter(r => lessonOf(r) <= maxLesson).sort((a, b) => lessonOf(a) - lessonOf(b));
      if (ms.length) { any = true; relax(i + 1, { t: ch, refs: ms, morph: true }, 4); }
    }
    if (!any) relax(i + 1, { t: ch, unknown: true }, 100);
  }
  return best[N].toks;
}

/** Attach pinyin (with tone marks + numbers) to tokens and apply 一/不 sandhi. */
export function pinyinTokens(tokens) {
  const flat = [];
  for (const tok of tokens) {
    if (tok.p || tok.unknown) continue;
    const r = tok.refs[0];
    let syl = r.kind === 'name' ? r.n.syl : r.e.syl[r.i];
    if (r.kind === 'morph') { const s0 = syl[r.pos]; syl = [{ ...s0, cap: false, tone: s0.tone === 5 ? (UNDER_TONE[tok.t] || 5) : s0.tone }]; }
    tok.syl = syl.map((s, k) => {
      const hanzi = [...tok.t][k];
      return { hanzi, base: s.base, tone: s.tone, er: s.er, cap: s.cap, single: tok.t.length === 1 && (hanzi === '一' || hanzi === '不'), underTone: UNDER_TONE[hanzi] };
    });
    flat.push(...tok.syl);
  }
  applySandhi(flat);
  for (const tok of tokens) if (tok.syl) {
    tok.py = tok.syl.map(s => mark(s.base, s.tone, s.er, s.cap));
    tok.tones = tok.syl.map(s => s.tone);
    delete tok.syl;
  }
  return tokens;
}
