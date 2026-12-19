// Client-side pinyin helpers: normalise typed answers (tone marks or numbers), compare, render.
const MARKS: Record<string, [string, number]> = {
  ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4], ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4],
  ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4], ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4],
  ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4], ǖ: ['v', 1], ǘ: ['v', 2], ǚ: ['v', 3], ǜ: ['v', 4], ü: ['v', 0],
};
const VOWELS: Record<string, string> = { a: 'āáǎàa', e: 'ēéěèe', i: 'īíǐìi', o: 'ōóǒòo', u: 'ūúǔùu', v: 'ǖǘǚǜü' };

export type Syl = { base: string; tone: number };

/** Parse a marked syllable ("mǎi") into base + tone (5 = neutral). */
export function parseMarked(s: string): Syl {
  let tone = 0;
  let base = '';
  for (const ch of s.toLowerCase()) {
    const m = MARKS[ch];
    if (m) { base += m[0]; if (m[1]) tone = m[1]; } else base += ch;
  }
  return { base: base.replace(/[^a-z]/g, ''), tone: tone || 5 };
}

export function markSyl(base: string, tone: number): string {
  const t = tone >= 1 && tone <= 4 ? tone - 1 : 4;
  let idx = -1;
  if (base.includes('a')) idx = base.indexOf('a');
  else if (base.includes('e')) idx = base.indexOf('e');
  else if (base.includes('ou')) idx = base.indexOf('o');
  else for (let k = base.length - 1; k >= 0; k--) if ('iouv'.includes(base[k])) { idx = k; break; }
  let res = '';
  for (let k = 0; k < base.length; k++) res += k === idx ? VOWELS[base[k]][t] : base[k] === 'v' ? 'ü' : base[k];
  return res;
}

/**
 * Normalise a typed pinyin answer into a list of numbered syllables ("mai3 dong1xi5").
 * Accepts tone marks, tone numbers (mai3), "v" or "u:" for ü, spaces/apostrophes anywhere.
 */
export function normalizeTyped(input: string): Syl[] {
  const s = input.toLowerCase().replace(/u:/g, 'v').replace(/ü/g, 'v').replace(/[’'\-·]/g, ' ').trim();
  const out: Syl[] = [];
  // split into chunks of letters (with marks) optionally followed by a tone digit
  const re = /([a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+)([0-5])?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const chunk = m[1];
    const digit = m[2] ? Number(m[2]) : 0;
    const p = parseMarked(chunk);
    const tone = digit || p.tone;
    out.push({ base: p.base, tone: tone === 0 ? 5 : tone });
  }
  return out;
}

/** Turn a reference syllable list (marked strings) into Syl[]. */
export const refSyls = (py: string[]) => py.map(parseMarked);

/** Join syllables without spaces into a comparable string (ignores word boundaries). */
const flat = (ss: Syl[]) => ss.map(s => s.base).join('');

/**
 * Compare typed pinyin to a reference. Returns { letters, tones, toneErrors[] }.
 * Word boundaries are ignored; a typed chunk may hold several syllables (xihuan3? no):
 * we compare letters on the flattened string and tones per syllable when counts match.
 */
export function comparePinyin(input: string, ref: string[]) {
  const typed = normalizeTyped(input);
  const want = refSyls(ref);
  const letters = flat(typed) === flat(want);
  if (!letters) return { letters: false, tones: false, toneErrors: [] as number[] };
  // when the learner typed one chunk for several syllables with marks, re-split by reference lengths
  let typedSyls = typed;
  if (typed.length !== want.length) {
    const marks = [...input.toLowerCase()].filter(c => MARKS[c] && MARKS[c][1]).map(c => MARKS[c][1]);
    if (marks.length === want.filter(w => w.tone !== 5).length) {
      let k = 0;
      typedSyls = want.map(w => ({ base: w.base, tone: w.tone === 5 ? 5 : marks[k++] }));
    } else {
      return { letters: true, tones: false, toneErrors: want.map((_, i) => i) };
    }
  }
  const toneErrors: number[] = [];
  want.forEach((w, i) => {
    const t = typedSyls[i].tone;
    const ok = t === w.tone || (w.tone === 5 && (t === 5 || t === 0));
    if (!ok) toneErrors.push(i);
  });
  return { letters: true, tones: toneErrors.length === 0, toneErrors };
}

export const toneOf = (syl: string) => parseMarked(syl).tone;
export const numbered = (syl: string) => { const p = parseMarked(syl); return p.base.replace('v', 'ü') + (p.tone === 5 ? '' : p.tone); };
