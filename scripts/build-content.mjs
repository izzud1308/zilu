#!/usr/bin/env node
// Builds public/content/<book>/*.json from content/books/<book>/ and validates everything.
// Usage: node scripts/build-content.mjs [--check] [--report]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadBook, buildIndex, segment, pinyinTokens, PUNCT } from './lib/content.mjs';
import { mark, splitPinyin } from './lib/pinyin.mjs';

const require = createRequire(import.meta.url);
const OpenCC = require('opencc-js');
const toSimp = OpenCC.Converter({ from: 'tw', to: 'cn' });

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = new Set(process.argv.slice(2));
const CHECK_ONLY = args.has('--check');
const REPORT = args.has('--report');

const problems = { error: [], warn: [] };
const err = (m) => problems.error.push(m);
const warn = (m) => problems.warn.push(m);

const books = fs.readdirSync(path.join(ROOT, 'content/books'));
const manifest = { version: 1, built: new Date().toISOString(), books: [] };

for (const bookId of books) {
  const root = path.join(ROOT, 'content/books', bookId);
  const { book, entries, names, grammar, texts, errors } = loadBook(root);
  errors.forEach(err);
  const index = buildIndex(entries, names);
  const lessonNums = book.lessons.map(l => l.n);

  // ---------- lexicon checks ----------
  const formLessons = new Map();
  for (const e of entries) for (const f of e.forms) {
    if (!formLessons.has(f)) formLessons.set(f, []);
    formLessons.get(f).push(e);
  }
  for (const [f, list] of formLessons) {
    const ls = [...new Set(list.map(e => e.lesson))];
    if (ls.length > 1) {
      // same form in several lessons must be a genuinely different sense (different arti)
      const artis = new Set(list.map(e => e.arti));
      if (artis.size < list.length) err(`kata "${f}" muncul ganda dengan arti sama di Bab ${ls.join(', ')}`);
    }
  }
  const measureForms = new Set(entries.filter(e => e.cls === 'm').flatMap(e => e.forms));
  for (const e of entries) for (const m of e.measure) {
    if (!measureForms.has(m) && !['座', '場', '副', '頂'].includes(m)) err(`kata satuan ${m} untuk ${e.forms[0]} belum ada di leksikon`);
  }

  // character workbook coverage: each writing hanzi must be readable by its lesson
  const wbPath = path.join(root, 'shared', 'writing.json');
  const writing = fs.existsSync(wbPath) ? JSON.parse(fs.readFileSync(wbPath, 'utf8')) : {};
  const charFirst = new Map();
  for (const e of entries) if (e.lesson !== 'W') for (const f of e.forms) for (const c of f) {
    if (!charFirst.has(c) || charFirst.get(c) > e.lesson) charFirst.set(c, e.lesson);
  }
  for (const [L, chars] of Object.entries(writing)) for (const c of chars) {
    if (!charFirst.has(c)) err(`hanzi tulis ${c} (Bab ${L}) tidak ada di leksikon`);
    else if (charFirst.get(c) > Number(L)) err(`hanzi tulis ${c} (Bab ${L}) baru muncul di leksikon Bab ${charFirst.get(c)}`);
  }

  // ---------- helpers ----------
  const tokenize = (zh, maxLesson, idx = index) => pinyinTokens(segment(zh, idx, maxLesson));
  const lessonOfRef = (r) => r.kind === 'name' ? r.n.lesson : (r.e.lesson === 'W' ? 99 : r.e.lesson);
  // choose the contextual sense when one form has several entries (家 home/measure, 好 good/very, 多 many/more than…)
  const NUMLIKE = /^[一二三四五六七八九十百千萬零兩幾這那哪每]+$/;
  const STATIVE = new Set(entries.filter(e => e.cls === 'vs').flatMap(e => e.forms));
  function chooseSenses(toks, maxLesson, gloss = {}) {
    toks.forEach((t, i) => {
      if (!t.refs || t.refs.length < 2) return;
      const words = t.refs.filter(r => r.kind === 'word' && lessonOfRef(r) <= maxLesson);
      if (words.length < 2) return;
      let pick;
      const g = gloss[t.t];
      if (g) pick = words.find(r => r.e.arti.includes(g) || g.split(/[,;]\s*/).some(x => r.e.arti.includes(x)));
      const prev = toks.slice(0, i).reverse().find(x => !x.p);
      const next = toks.slice(i + 1).find(x => !x.p);
      if (!pick && prev && NUMLIKE.test(prev.t)) pick = words.find(r => r.e.cls === 'm') ?? words.find(r => r.e.cls === 'num' && r.e.arti.includes('lebih'));
      if (!pick && next && STATIVE.has(next.t)) pick = words.find(r => r.e.cls === 'adv');
      // 到 at the end of a clause (到了, 到嗎) is the verb "arrive"
      if (!pick && t.t === '到' && (!next || ['了', '嗎', '呢'].includes(next.t) || toks[i + 1]?.p)) pick = words.find(r => r.e.cls === 'v');
      if (pick) t.refs = [pick, ...t.refs.filter(r => r !== pick)];
    });
    return toks;
  }
  function checkSentence(zh, maxLesson, where, allowNew = new Set(), idx = index, gloss = {}) {
    const toks = chooseSenses(tokenize(zh, maxLesson, idx), maxLesson, gloss);
    const unknown = [];
    for (const t of toks) {
      if (t.unknown) unknown.push(t.t);
      else if (!t.p && lessonOfRef(t.refs[0]) > maxLesson && !allowNew.has(t.t)) unknown.push(`${t.t}(Bab ${lessonOfRef(t.refs[0])})`);
    }
    if (/[,.?!;:]/.test(zh.replace(/[0-9A-Za-z][.,:][0-9]/g, ''))) err(`${where}: tanda baca setengah lebar di "${zh}"`);
    if (unknown.length) err(`${where}: kata di luar Bab ≤${maxLesson}: ${unknown.join(' ')} — "${zh}"`);
    return toks;
  }

  // ---------- grammar ----------
  const grammarOut = [];
  for (const g of grammar) {
    if (!lessonNums.includes(g.lesson)) err(`grammar ${g.id}: bab tidak valid`);
    for (const c of g.contoh || []) c.tokens = checkSentence(c.zh, g.lesson, `grammar ${g.id} contoh`).map(compactTok);
    for (const k of g.kesalahan || []) for (const b of String(k.benar).split(' / ')) checkSentence(b, g.lesson, `grammar ${g.id} benar`);
    for (const d of g.drill || []) checkSentence(String(d.jawab), g.lesson, `grammar ${g.id} drill`);
    if (g.match) {
      const re = new RegExp(g.match);
      for (const c of g.contoh || []) if (c.pola !== false && !re.test(c.zh)) warn(`grammar ${g.id}: contoh tidak cocok pola deteksi: ${c.zh}`);
    }
    grammarOut.push({ ...g, simp: { title: g.title } });
  }
  const grammarIds = new Set(grammar.map(g => g.id));

  // ---------- texts ----------
  const textIds = new Set();
  const textsOut = [];
  const wordUse = new Map(); // entry id -> count
  for (const t of texts) {
    const where = `teks ${t.id}`;
    if (!t.id || textIds.has(t.id)) err(`${where}: id kosong/ganda (${t._file})`);
    textIds.add(t.id);
    const maxL = t.lesson;
    // expanded texts: new words are declared as { 詞: "pīnyīn | arti" } and added to a per-text index
    const baru = {};
    let tIndex = index;
    const extra = [];
    for (const [zh, v] of Object.entries(t.baru || {})) {
      const [py, arti] = String(v).split('|').map(x => x.trim());
      const syl = splitPinyin(py ?? '', [...zh].length);
      if (!syl || !arti) { err(`${where}: kata baru ${zh} perlu format "pinyin | arti"`); continue; }
      baru[zh] = arti;
      extra.push({ id: `new:${zh}`, lesson: t.lesson, forms: [zh], pinyin: [py], syl: [syl], arti, cls: 'baru', src: [], measure: [] });
      if (index.byForm.has(zh)) warn(`${where}: kata baru ${zh} sudah ada di leksikon`);
    }
    if (extra.length) tIndex = buildIndex([...entries, ...extra], names);
    const allowNew = new Set(Object.keys(baru));
    for (const k of ['title', 'titleId', 'genre', 'level', 'lines']) if (t[k] === undefined) err(`${where}: field ${k} hilang`);
    if (t.title) checkSentence(t.title, maxL, `${where} judul`, allowNew, tIndex);
    const lines = (t.lines || []).map((ln, i) => {
      const toks = checkSentence(ln.zh, maxL, `${where} baris ${i + 1}`, allowNew, tIndex, ln.gloss);
      if (!ln.id) err(`${where} baris ${i + 1}: terjemahan hilang`);
      for (const tk of toks) if (tk.refs) for (const r of tk.refs.slice(0, 1)) if (r.kind === 'word' && !r.e.id.startsWith('new:')) wordUse.set(r.e.id, (wordUse.get(r.e.id) || 0) + 1);
      return { s: ln.speaker, zh: ln.zh, zhs: toSimp(ln.zh), id: ln.id, gloss: ln.gloss, tokens: toks.map(compactTok) };
    });
    // expanded mode: each new word must appear ≥3 times and density ≤ 1 per 30 chars
    if (t.mode === 'expanded') {
      const allZh = lines.map(l => l.zh).join('');
      const chars = [...allZh].filter(c => !PUNCT.includes(c)).length;
      for (const w of allowNew) {
        const n = allZh.split(w).length - 1;
        if (n < 3) warn(`${where}: kata baru ${w} hanya muncul ${n}×`);
      }
      if (allowNew.size > Math.ceil(chars / 30)) warn(`${where}: kepadatan kata baru terlalu tinggi`);
    } else if (allowNew.size) err(`${where}: mode strict tidak boleh memiliki kata baru`);
    for (const g of t.grammar || []) {
      if (!grammarIds.has(g)) err(`${where}: grammar ${g} tidak ada`);
      else {
        const gm = grammar.find(x => x.id === g);
        if (gm.lesson > maxL) err(`${where}: grammar ${g} dari Bab ${gm.lesson}`);
        if (gm.match && !lines.some(l => new RegExp(gm.match).test(l.zh))) warn(`${where}: pola ${g} tidak terdeteksi`);
      }
    }
    for (const [i, q] of (t.questions || []).entries()) {
      if (!q.q || q.a === undefined) err(`${where}: pertanyaan ${i + 1} tidak lengkap`);
      if (q.type === 'mc' && !(q.options || []).includes(q.a)) err(`${where}: jawaban pertanyaan ${i + 1} tidak ada di pilihan`);
      if (q.zh) checkSentence(q.q, maxL, `${where} pertanyaan ${i + 1}`, allowNew, tIndex);
    }
    const charCount = lines.reduce((n, l) => n + [...l.zh].filter(c => !PUNCT.includes(c)).length, 0);
    textsOut.push({
      id: t.id, lesson: t.lesson, title: t.title, titleS: toSimp(t.title), titleId: t.titleId, genre: t.genre,
      level: t.level, mode: t.mode || 'strict', grammar: t.grammar || [], baru, chars: charCount,
      series: t.series, lines, questions: t.questions || [], note: t.note,
    });
  }

  // ---------- characters (radicals, strokes) ----------
  const allChars = new Set();
  for (const e of entries) for (const f of e.forms) for (const c of f) allChars.add(c);
  for (const n of names) for (const c of n.zh) allChars.add(c);
  // Make Me a Hanzi dictionary: the full file is optional (download for new books); a subset is committed.
  const mmah = new Map();
  const full = path.join(ROOT, 'scripts/.mmah-dictionary.txt');
  const subset = path.join(ROOT, 'scripts/data/mmah-subset.jsonl');
  const want = new Set([...allChars].flatMap(c => [c, toSimp(c)]));
  const src = fs.existsSync(full) ? full : subset;
  for (const line of fs.readFileSync(src, 'utf8').split('\n')) {
    if (!line) continue;
    const o = JSON.parse(line);
    if (want.has(o.character)) mmah.set(o.character, o);
  }
  if (src === full && !CHECK_ONLY) fs.writeFileSync(subset, [...mmah.values()].map(o => JSON.stringify({ character: o.character, definition: o.definition, radical: o.radical, decomposition: o.decomposition })).join('\n') + '\n');
  for (const c of want) if (!mmah.has(c)) warn(`hanzi ${c} tidak ada di kamus Make Me a Hanzi`);
  const writingLesson = new Map();
  for (const [L, cs] of Object.entries(writing)) for (const c of cs) if (!writingLesson.has(c)) writingLesson.set(c, Number(L));
  const strokeDir = path.join(ROOT, 'node_modules/hanzi-writer-data');
  const chars = {};
  let missingStroke = 0;
  for (const c of allChars) {
    const m = mmah.get(c);
    const s = toSimp(c);
    const hasStroke = fs.existsSync(path.join(strokeDir, `${c}.json`));
    if (!hasStroke) missingStroke++;
    chars[c] = {
      s: s !== c ? s : undefined, r: m?.radical, d: m?.decomposition, def: m?.definition,
      w: writingLesson.get(c), first: charFirst.get(c), stroke: hasStroke ? 1 : 0,
      sStroke: s !== c && fs.existsSync(path.join(strokeDir, `${s}.json`)) ? 1 : undefined,
    };
    if (writingLesson.has(c) && !hasStroke) err(`data goresan untuk ${c} tidak ada`);
  }

  // ---------- phonetics: polyphones, tone minimal pairs, homophones, confusables ----------
  const readings = new Map(); // char -> Map(reading -> [words])
  for (const e of entries) if (e.lesson !== 'W') e.forms.forEach((f, i) => [...f].forEach((c, k) => {
    const s = e.syl[i][k];
    if (!s || s.base === 'r') return;
    if (s.tone === 5 && [...f].length > 1) return; // neutral tone in compounds is not a distinct reading
    const key = s.base + s.tone;
    if (!readings.has(c)) readings.set(c, new Map());
    const m = readings.get(c);
    if (!m.has(key)) m.set(key, []);
    if (m.get(key).length < 4) m.get(key).push(e.id);
  }));
  const sandhiChars = new Set(['一', '不']);
  const polyphones = [];
  for (const [c, m] of readings) {
    const bases = new Set([...m.keys()].map(k => k.slice(0, -1)));
    const tones = new Set([...m.keys()].map(k => k.slice(-1)));
    if (m.size > 1 && !sandhiChars.has(c) && (bases.size > 1 || tones.size > 1)) {
      polyphones.push({ c, r: [...m.entries()].map(([k, ws]) => ({ py: k, words: ws })) });
      if (chars[c]) chars[c].poly = 1;
    }
  }
  const toneless = new Map();
  const homo = new Map();
  for (const e of entries) if (e.lesson !== 'W' && e.cls !== 'nama') {
    const syl = e.syl[0];
    if (!syl.length) continue;
    const base = syl.map(s => s.base).join(' ');
    const full = syl.map(s => s.base + s.tone).join(' ');
    if (!toneless.has(base)) toneless.set(base, new Map());
    const tm = toneless.get(base);
    if (!tm.has(full)) tm.set(full, []);
    tm.get(full).push(e.id);
    if (!homo.has(full)) homo.set(full, []);
    homo.get(full).push(e.id);
  }
  const minimalPairs = [...toneless.entries()].filter(([, m]) => m.size > 1).map(([base, m]) => ({ base, groups: [...m.entries()].map(([py, ids]) => ({ py, ids })) }));
  const homophones = [...homo.entries()].filter(([, ids]) => new Set(ids.map(id => id.split('.')[1].split('#')[0])).size > 1).map(([py, ids]) => ({ py, ids }));
  const confusables = readTsvLocal(path.join(root, 'shared', 'confusables.tsv')).map(([cs, note]) => ({ chars: cs.split(' ').filter(c => allChars.has(c)), note })).filter(g => g.chars.length > 1);

  // ---------- lexicon output ----------
  const lexOut = entries.map(e => ({
    id: e.id, lesson: e.lesson, f: e.forms, fs: e.forms.map(f => toSimp(f)), py: e.pinyin,
    tones: e.syl.map(s => s.map(x => x.tone)), ps: e.syl.map(s => s.map(x => mark(x.base, x.tone, x.er, x.cap))), arti: e.arti, cls: e.cls, src: e.src.join(''),
    m: e.measure.length ? e.measure : undefined, ol: e.officialLesson || undefined, note: e.note,
    uses: wordUse.get(e.id) || 0,
  }));

  // ---------- coverage report ----------
  const perLesson = {};
  for (const L of lessonNums) {
    const ws = entries.filter(e => e.lesson === L);
    const used = ws.filter(e => wordUse.get(e.id));
    perLesson[L] = { words: ws.length, usedInTexts: used.length, texts: textsOut.filter(t => t.lesson === L).length, unused: ws.filter(e => !wordUse.get(e.id)).map(e => e.forms[0]) };
  }

  // ---------- themes for Hafal "per tema" ----------
  const topicsFile = path.join(root, 'shared', 'topics.yaml');
  const topics = [];
  if (fs.existsSync(topicsFile)) {
    const YAML = require('yaml');
    const order = new Map(lexOut.map((e, i) => [e.id, i]));
    for (const t of YAML.parse(fs.readFileSync(topicsFile, 'utf8'))) {
      const ids = new Set();
      for (const spec of t.kata || []) {
        const m = /^([^/@]+)(?:\/([a-z]+))?(?:@(\d+))?$/.exec(String(spec));
        if (!m) { err(`tema ${t.id}: format kata tidak dikenal: ${spec}`); continue; }
        const [, form, cls, lesson] = m;
        const hits = lexOut.filter(e => e.f.includes(form) && e.cls !== 'instruksi' && (!cls || e.cls === cls) && (lesson === undefined || e.lesson === Number(lesson)));
        if (!hits.length) err(`tema ${t.id}: ${spec} tidak ada di leksikon`);
        hits.forEach(h => ids.add(h.id));
      }
      if (ids.size < 5) warn(`tema ${t.id}: hanya ${ids.size} kata`);
      topics.push({ id: t.id, title: t.judul, zh: t.zh, words: [...ids].sort((a, b) => order.get(a) - order.get(b)) });
    }
    const covered = new Set(topics.flatMap(t => t.words));
    console.log(`  tema: ${topics.length} tema, ${covered.size} kata bertema`);
  }

  if (!CHECK_ONLY) {
    const out = path.join(ROOT, 'public/content', bookId);
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(path.join(out, 'texts'), { recursive: true });
    fs.mkdirSync(path.join(out, 'strokes'), { recursive: true });
    const w = (f, o) => fs.writeFileSync(path.join(out, f), JSON.stringify(o));
    w('book.json', { ...book, counts: { words: entries.length, grammar: grammar.length, texts: textsOut.length, chars: allChars.size } });
    w('lexicon.json', lexOut);
    w('names.json', names.map(n => ({ zh: n.zh, zhs: toSimp(n.zh), py: n.py, arti: n.arti, lesson: n.lesson })));
    w('grammar.json', grammarOut);
    w('chars.json', chars);
    // sentence pool for exercises: grammar examples + text lines, each with tokens and translation
    const sentences = [];
    for (const g of grammarOut) (g.contoh || []).forEach((c, i) => {
      for (const part of splitDialogue(c.zh, c.id)) sentences.push({ id: `${g.id}.${i}${part.k}`, lesson: g.lesson, zh: part.zh, zhs: toSimp(part.zh), tr: part.id, tokens: chooseSenses(tokenize(part.zh, g.lesson), g.lesson).map(compactTok), src: `g:${g.id}` });
    });
    for (const t of textsOut) t.lines.forEach((l, i) => {
      if ([...l.zh].length < 4) return;
      sentences.push({ id: `${t.id}.${i}`, lesson: t.lesson, zh: l.zh, zhs: l.zhs, tr: l.id, tokens: l.tokens, src: `t:${t.id}`, mode: t.mode });
    });
    w('sentences.json', sentences);
    w('texts/index.json', textsOut.map(({ lines, questions, ...meta }) => ({ ...meta, lines: lines.length })));
    for (const t of textsOut) w(`texts/${t.id}.json`, t);
    for (const c of allChars) for (const x of [c, toSimp(c)]) {
      const src = path.join(strokeDir, `${x}.json`);
      if (fs.existsSync(src)) fs.copyFileSync(src, path.join(out, 'strokes', `${x}.json`));
    }
    w('phonetics.json', { polyphones, minimalPairs, homophones, confusables });
    w('topics.json', topics);
  }
  manifest.books.push({ id: bookId, title: book.title, lessons: book.lessons.length, words: entries.length, texts: textsOut.length, grammar: grammar.length });

  console.log(`  fonetik: ${polyphones.length} polifon, ${minimalPairs.length} pasangan nada, ${homophones.length} homofon, ${confusables.length} kelompok hanzi mirip`);
  console.log(`\n[${bookId}] ${entries.length} entri, ${names.length} nama, ${grammar.length} grammar, ${textsOut.length} teks, ${allChars.size} hanzi (${missingStroke} tanpa data goresan)`);
  for (const [L, c] of Object.entries(perLesson)) {
    console.log(`  Bab ${L}: ${c.words} kata, ${c.texts} teks, ${c.usedInTexts}/${c.words} kata dipakai di teks`);
    if (REPORT && c.unused.length) console.log(`    belum dipakai: ${c.unused.join(' ')}`);
  }
}
if (!CHECK_ONLY) fs.writeFileSync(path.join(ROOT, 'public/content/manifest.json'), JSON.stringify(manifest));

// "你喜歡喝什麼？——我喜歡喝茶。" → two sentences (dash-separated Q/A in grammar examples)
function splitDialogue(zh, id) {
  const zs = zh.split('——');
  const is = String(id).split(' — ');
  if (zs.length === 2 && is.length === 2) return [{ zh: zs[0], id: is[0], k: 'a' }, { zh: zs[1], id: is[1], k: 'b' }];
  return [{ zh, id, k: '' }];
}

function readTsvLocal(f) {
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#')).map(l => l.split('\t'));
}

function compactTok(t) {
  if (t.p) return { t: t.t, p: 1 };
  if (t.unknown) return { t: t.t, x: 1 };
  const r = t.refs[0];
  const isNew = r.kind !== 'name' && r.e.id.startsWith('new:');
  return { t: t.t, ts: toSimp(t.t), py: t.py, tn: t.tones, w: r.kind !== 'name' && !isNew ? r.e.id : undefined, nw: isNew ? 1 : undefined, mo: r.kind === 'morph' ? 1 : undefined, n: r.kind === 'name' ? 1 : undefined, alt: t.refs.length > 1 ? t.refs.slice(1).filter(x => x.kind === 'word').map(x => x.e.id) : undefined };
}

for (const w of problems.warn) console.log('PERINGATAN', w);
for (const e of problems.error) console.log('GALAT', e);
console.log(`\n${problems.error.length} galat, ${problems.warn.length} peringatan`);
process.exit(problems.error.length ? 1 : 0);
