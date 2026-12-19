import { describe, it, expect } from 'vitest';
import { comparePinyin, normalizeTyped, markSyl } from '../src/lib/pinyin';
import { gradeHanzi, gradeMeaning, gradeTranslation, normHanzi, diffChars } from '../src/lib/grade';

describe('typed pinyin', () => {
  it('accepts tone numbers and tone marks', () => {
    expect(comparePinyin('mai3', ['mǎi']).tones).toBe(true);
    expect(comparePinyin('mǎi', ['mǎi']).tones).toBe(true);
    expect(comparePinyin('xi3huan1', ['xǐ', 'huān']).tones).toBe(true);
    expect(comparePinyin('xǐhuān', ['xǐ', 'huān']).tones).toBe(true);
  });
  it('separates letter errors from tone errors', () => {
    const c = comparePinyin('mai4', ['mǎi']);
    expect(c.letters).toBe(true);
    expect(c.tones).toBe(false);
    expect(comparePinyin('mei3', ['mǎi']).letters).toBe(false);
  });
  it('treats neutral tone as optional number', () => {
    expect(comparePinyin('dong1xi', ['dōng', 'xi']).tones).toBe(true);
    expect(comparePinyin('dong1xi5', ['dōng', 'xi']).tones).toBe(true);
  });
  it('handles ü typed as v or u:', () => {
    expect(normalizeTyped('lv4')[0]).toEqual({ base: 'lv', tone: 4 });
    expect(normalizeTyped('lu:4')[0]).toEqual({ base: 'lv', tone: 4 });
    expect(markSyl('lv', 4)).toBe('lǜ');
  });
});

describe('hanzi grading', () => {
  const s2t = new Map([['买', '買'], ['书', '書']]);
  it('normalises punctuation, variants and simplified input', () => {
    expect(normHanzi('臺灣！', s2t)).toBe('台灣');
    expect(gradeHanzi('我想买两本书', ['我想買兩本書。'], new Map([...s2t, ['两', '兩']])).correct).toBe(true);
    expect(gradeHanzi('姊姊', ['姐姐']).correct).toBe(true);
  });
  it('detects same characters in the wrong order', () => {
    const g = gradeHanzi('我去學校八點', ['我八點去學校']);
    expect(g.correct).toBe(false);
    expect(g.sameCharsWrongOrder).toBe(true);
  });
  it('marks wrong characters', () => {
    const d = diffChars('他跑的很快', '他跑得很快');
    expect(d.answer.filter(x => !x.ok).map(x => x.ch)).toEqual(['的']);
    expect(d.missing).toEqual(['得']);
  });
});

describe('meaning grading', () => {
  it('accepts any listed meaning and small typos', () => {
    expect(gradeMeaning('rindu', 'ingin; berpikir, rindu').correct).toBe(true);
    expect(gradeMeaning('mahal', 'mahal').correct).toBe(true);
    expect(gradeMeaning('perpustkaan', 'perpustakaan').correct).toBe(true);
    expect(gradeMeaning('murah', 'mahal').correct).toBe(false);
  });
  it('scores free translations by keywords', () => {
    expect(gradeTranslation('MRT itu cepat dan praktis', 'MRT cepat sekaligus praktis.').correct).toBe(true);
    expect(gradeTranslation('saya suka kucing', 'MRT cepat sekaligus praktis.').correct).toBe(false);
  });
});
