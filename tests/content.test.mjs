import { describe, it, expect } from 'vitest';
import { splitPinyin, mark } from '../scripts/lib/pinyin.mjs';
import { loadBook, buildIndex, segment, pinyinTokens } from '../scripts/lib/content.mjs';

const book = loadBook(new URL('../content/books/shidai-1', import.meta.url).pathname);
const index = buildIndex(book.entries, book.names);
const py = (s, L = 8) => pinyinTokens(segment(s, index, L)).filter(t => !t.p).map(t => t.py.join('')).join(' ');

describe('pinyin', () => {
  it('splits syllables to match the character count', () => {
    expect(splitPinyin('xǐhuān', 2).map(s => s.base)).toEqual(['xi', 'huan']);
    expect(splitPinyin("kě'ài", 2).map(s => s.tone)).toEqual([3, 4]);
    expect(splitPinyin('dàngāo', 2).map(s => s.base)).toEqual(['dan', 'gao']);
    expect(splitPinyin('nǎr', 2).map(s => s.base)).toEqual(['na', 'r']);
  });
  it('places tone marks by the standard rule', () => {
    expect(mark('xiu', 1)).toBe('xiū');
    expect(mark('gui', 4)).toBe('guì');
    expect(mark('lv', 4)).toBe('lǜ');
    expect(mark('zhou', 1)).toBe('zhōu');
    expect(mark('ma', 5)).toBe('ma');
  });
});

describe('segmentation and sandhi', () => {
  it('applies 不 sandhi', () => {
    expect(py('我不是老師')).toBe('wǒ bú shì lǎoshī');
    expect(py('我不喝茶')).toBe('wǒ bù hē chá');
  });
  it('applies 一 sandhi except in numbers and dates', () => {
    expect(py('一個人')).toBe('yí ge rén');
    expect(py('一本書')).toBe('yì běn shū');
    expect(py('十一月一號')).toBe('shí yī yuè yī hào');
    expect(py('一百一十五')).toBe('yì bǎi yī shí wǔ');
  });
  it('handles split verbs as morphemes', () => {
    expect(py('她唱歌唱得很好', 6)).toBe('tā chànggē chàng de hěn hǎo');
    expect(py('你喜不喜歡', 1)).toBe('nǐ xǐ bù xǐhuān');
  });
  it('prefers words known at the given lesson', () => {
    const toks = segment('不要', index, 2).filter(t => !t.p);
    expect(toks.map(t => t.t)).toEqual(['不', '要']);
    const toks6 = segment('不要', index, 6).filter(t => !t.p);
    expect(toks6.map(t => t.t)).toEqual(['不要']);
  });
  it('finds no unknown characters in the whole lexicon', () => {
    for (const e of book.entries) for (const f of e.forms) {
      expect(segment(f, index).some(t => t.unknown), f).toBe(false);
    }
  });
});

describe('lexicon', () => {
  it('has every lesson 0–8 populated', () => {
    for (let L = 0; L <= 8; L++) expect(book.entries.filter(e => e.lesson === L).length).toBeGreaterThan(20);
  });
  it('has 40 grammar points', () => {
    expect(book.grammar.length).toBe(40);
  });
});
