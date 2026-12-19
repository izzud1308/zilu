// Grading of typed answers: hanzi (with variant and simplified tolerance), Indonesian meanings, keywords.

const PUNCT = /[，。？！、：；「」『』（）《》…—～·．,.?!:;"'()\s\u3000]/g;
const VARIANTS: [string, string][] = [['臺', '台'], ['姊', '姐'], ['週', '周'], ['裏', '裡'], ['祕', '秘'], ['麼', '么']];

/** Normalise a hanzi string: strip punctuation/space, unify variants, map simplified → traditional. */
export function normHanzi(s: string, s2t?: Map<string, string>) {
  let out = '';
  for (const ch of s.replace(PUNCT, '')) {
    let c = s2t?.get(ch) ?? ch;
    for (const [a, b] of VARIANTS) if (c === a) c = b;
    out += c;
  }
  // full-width ascii digits/letters → half
  return out.replace(/[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
}

export type CharDiff = { ch: string; ok: boolean }[];

/** LCS-based diff: which characters of the answer match the reference (for marking mistakes). */
export function diffChars(answer: string, ref: string): { answer: CharDiff; missing: string[] } {
  const a = [...answer];
  const b = [...ref];
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const okA = new Array(a.length).fill(false);
  const okB = new Array(b.length).fill(false);
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { okA[i] = okB[j] = true; i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  return { answer: a.map((ch, k) => ({ ch, ok: okA[k] })), missing: b.filter((_, k) => !okB[k]) };
}

export type HanziGrade = { correct: boolean; best: string; diff: CharDiff; missing: string[]; sameCharsWrongOrder: boolean };

export function gradeHanzi(input: string, refs: string[], s2t?: Map<string, string>): HanziGrade {
  const a = normHanzi(input, s2t);
  let best = refs[0];
  let bestScore = -1;
  for (const r of refs) {
    const n = normHanzi(r, s2t);
    if (n === a) return { correct: true, best: r, diff: [...a].map(ch => ({ ch, ok: true })), missing: [], sameCharsWrongOrder: false };
    const d = diffChars(a, n);
    const score = d.answer.filter(x => x.ok).length - d.missing.length;
    if (score > bestScore) { bestScore = score; best = r; }
  }
  const n = normHanzi(best, s2t);
  const d = diffChars(a, n);
  const sorted = (s: string) => [...s].sort().join('');
  return { correct: false, best, diff: d.answer, missing: d.missing, sameCharsWrongOrder: a.length > 1 && sorted(a) === sorted(n) };
}

// ---------- Indonesian meaning ----------
const STOP = new Set(['yang', 'di', 'ke', 'dari', 'dan', 'itu', 'ini', 'untuk', 'dengan', 'sebuah', 'seorang', 'sang', 'si', 'para', 'nya', 'adalah']);
const normId = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s: string) => normId(s).split(' ').filter(w => w && !STOP.has(w));

export function lev(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** Candidate meanings from an `arti` field like "ingin; berpikir, rindu". */
export function meaningCandidates(arti: string) {
  return arti.split(/[;,/]| atau /).map(s => s.trim()).filter(Boolean);
}

export type MeaningGrade = { correct: boolean; close: boolean };

export function gradeMeaning(input: string, arti: string): MeaningGrade {
  const inW = words(input);
  if (!inW.length) return { correct: false, close: false };
  const cands = meaningCandidates(arti);
  const near = (x: string, y: string) => x === y || (x.length >= 5 && lev(x, y) <= 1) || (x.length >= 4 && y.startsWith(x) && y.length - x.length <= 3);
  for (const c of cands) {
    const cw = words(c);
    if (!cw.length) continue;
    if (normId(c) === normId(input)) return { correct: true, close: false };
    // every typed content word appears in the candidate, and the typed answer covers its head word
    const allIn = inW.every(w => cw.some(x => near(w, x)));
    const coversHead = cw.some(x => inW.some(w => near(w, x)));
    if (allIn && coversHead) return { correct: true, close: false };
  }
  const anyClose = cands.some(c => words(c).some(x => inW.some(w => lev(w, x) <= 2 && w.length > 3)));
  return { correct: false, close: anyClose };
}

/** Keyword grading for free Indonesian translations of a sentence. */
export function gradeTranslation(input: string, ref: string) {
  const ref_ = words(ref).filter(w => w.length > 2);
  const inp = words(input);
  if (!ref_.length) return { score: 0, correct: false };
  const hit = ref_.filter(w => inp.some(x => x === w || (w.length >= 5 && lev(x, w) <= 1) || x.startsWith(w.slice(0, 5)))).length;
  const score = hit / ref_.length;
  return { score, correct: score >= 0.6 };
}
