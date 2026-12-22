import { describe, it, expect } from 'vitest';
import { examPassed, chunk, stepIndex, wordsBefore, newDrill, answerDrill, drillDone, currentId, pickReview, reviewTooWeak, toneVariants, seeded, skipDrill, knowDrill, checkGroups, groupEndingAt, stepsKey, parseSteps, newCardReview, markCard, undoCard, cardTally } from '../src/lib/hafalCore';
import { comparePinyin } from '../src/lib/pinyin';

describe('chunk', () => {
  it('splits into steps of the given size', () => {
    expect(chunk([...Array(24).keys()], 10).map(s => s.length)).toEqual([10, 10, 4]);
    expect(chunk([...Array(22).keys()], 10).map(s => s.length)).toEqual([10, 12]);
    expect(chunk([...Array(44).keys()], 10).map(s => s.length)).toEqual([10, 10, 10, 10, 4]);
    expect(chunk([...Array(59).keys()], 10).map(s => s.length)).toEqual([10, 10, 10, 10, 10, 9]);
    expect(chunk([...Array(24).keys()], 5).map(s => s.length)).toEqual([5, 5, 5, 5, 4]);
  });
  it('keeps every item exactly once and in order', () => {
    const xs = [...Array(77).keys()];
    expect(chunk(xs, 10).flat()).toEqual(xs);
    expect(chunk([], 10)).toEqual([]);
    expect(chunk([1, 2], 10)).toEqual([[1, 2]]);
  });
  it('finds the current step', () => {
    const lens = [10, 10, 14];
    expect(stepIndex(lens, 0)).toBe(0);
    expect(stepIndex(lens, 10)).toBe(1);
    expect(stepIndex(lens, 20)).toBe(2);
    expect(stepIndex(lens, 34)).toBe(3);
    expect(wordsBefore(lens, 2)).toBe(20);
  });
});

describe('drill', () => {
  it('needs two correct answers per word', () => {
    let d = newDrill(['a', 'b', 'c'], seeded(1));
    let n = 0;
    while (!drillDone(d) && n < 50) { d = answerDrill(d, true, seeded(n)); n++; }
    expect(drillDone(d)).toBe(true);
    expect(n).toBe(6);
    expect(Object.values(d.stage).every(s => s === 2)).toBe(true);
  });
  it('a wrong answer resets the word and brings it back later, not immediately', () => {
    let d = newDrill(['a', 'b', 'c', 'd', 'e'], seeded(2));
    const first = currentId(d);
    d = answerDrill(d, false, () => 0);
    expect(d.stage[first]).toBe(0);
    expect(d.misses[first]).toBe(1);
    expect(currentId(d)).not.toBe(first);
    expect(d.queue.indexOf(first)).toBe(2);
    expect(d.queue.length).toBe(5);
  });
  it('finishes even with mistakes', () => {
    const rnd = seeded(3);
    let d = newDrill([...'abcdefghij'], rnd);
    let n = 0;
    while (!drillDone(d) && n < 200) { d = answerDrill(d, rnd() > 0.3, rnd); n++; }
    expect(drillDone(d)).toBe(true);
    expect(d.correct).toBeGreaterThanOrEqual(20);
  });
});

describe('pickReview', () => {
  const cands = [...Array(30).keys()].map(i => ({ id: `w${i}`, wrong: i === 25 || i === 26, recall: i / 30 }));
  it('takes at most n, with wrong words first and weak words included', () => {
    const r = pickReview(cands, 10, seeded(4));
    expect(r.length).toBe(10);
    expect(new Set(r).size).toBe(10);
    expect(r).toContain('w25');
    expect(r).toContain('w26');
    for (const w of ['w0', 'w1', 'w2', 'w3', 'w4']) expect(r).toContain(w);
  });
  it('returns everything (shuffled) when the pool is small', () => {
    expect(pickReview(cands.slice(0, 6), 10, seeded(5)).sort()).toEqual(['w0', 'w1', 'w2', 'w3', 'w4', 'w5']);
  });
  it('flags a weak review', () => {
    expect(reviewTooWeak(10, 4)).toBe(true);
    expect(reviewTooWeak(10, 3)).toBe(false);
    expect(reviewTooWeak(2, 2)).toBe(false);
  });
});

describe('toneVariants', () => {
  it('changes tones only and never returns the original', () => {
    const v = toneVariants([['xi', 3], ['huan', 1]], 3, seeded(6));
    expect(v.length).toBe(3);
    for (const x of v) {
      expect(x.map(s => s[0])).toEqual(['xi', 'huan']);
      expect(x).not.toEqual([['xi', 3], ['huan', 1]]);
    }
    expect(new Set(v.map(x => JSON.stringify(x))).size).toBe(3);
  });
});

describe('flexible drill', () => {
  it('needs only one correct answer when need = 1', () => {
    let d = newDrill(['a', 'b', 'c'], seeded(7));
    for (let k = 0; k < 3; k++) d = answerDrill(d, true, seeded(k), 1);
    expect(drillDone(d)).toBe(true);
  });
  it('skip moves the word to the back without grading', () => {
    const d = newDrill(['a', 'b', 'c'], seeded(8));
    const first = currentId(d);
    const s = skipDrill(d);
    expect(s.queue[s.queue.length - 1]).toBe(first);
    expect(s.answered).toBe(0);
    expect(s.stage[first]).toBe(0);
    expect(skipDrill(newDrill(['x']))).toEqual(newDrill(['x']));
  });
  it('"sudah tahu" removes the word and marks it learned', () => {
    const d = newDrill(['a', 'b'], seeded(9));
    const first = currentId(d);
    const k = knowDrill(d);
    expect(k.queue).not.toContain(first);
    expect(k.stage[first]).toBe(2);
  });
  it('pinyin letters are checked separately from tones (tanpa nada)', () => {
    const c = comparePinyin('xihuan', ['xǐ', 'huān']);
    expect(c.letters).toBe(true);
    expect(c.tones).toBe(false);
    expect(comparePinyin('mai', ['mǎi']).letters).toBe(true);
    expect(comparePinyin('mei', ['mǎi']).letters).toBe(false);
  });
});

describe('group tests every N steps', () => {
  it('groups steps and merges a single leftover step', () => {
    expect(checkGroups(6, 3)).toEqual([[0, 2], [3, 5]]);
    expect(checkGroups(7, 3)).toEqual([[0, 2], [3, 6]]);
    expect(checkGroups(5, 3)).toEqual([[0, 2], [3, 4]]);
    expect(checkGroups(9, 2)).toEqual([[0, 1], [2, 3], [4, 5], [6, 8]]);
    expect(checkGroups(3, 3)).toEqual([[0, 2]]);
    expect(checkGroups(1, 3)).toEqual([]);
    expect(checkGroups(6, 0)).toEqual([]);
  });
  it('finds the group a step closes', () => {
    const g = checkGroups(7, 3);
    expect(groupEndingAt(g, 2)).toEqual([0, 2]);
    expect(groupEndingAt(g, 5)).toBeUndefined();
    expect(groupEndingAt(g, 6)).toEqual([3, 6]);
  });
  it('writes and reads step selections', () => {
    expect(stepsKey([2, 0, 1])).toBe('0-2');
    expect(stepsKey([0, 3])).toBe('0,3');
    expect(stepsKey([4])).toBe('4');
    expect(parseSteps('0-2')).toEqual([0, 1, 2]);
    expect(parseSteps('0,3')).toEqual([0, 3]);
    expect(parseSteps('4')).toEqual([4]);
  });
});

describe('flashcard review (each card once)', () => {
  it('shows every card exactly once and counts marks', () => {
    let r = newCardReview(['a', 'b', 'c', 'a'], true, seeded(10));
    expect(r.order.length).toBe(3);
    expect(new Set(r.order).size).toBe(3);
    r = markCard(r, 'hafal'); r = markCard(r, 'belum'); r = markCard(r, 'hafal');
    const t = cardTally(r);
    expect(t.finished).toBe(true);
    expect(t.hafal).toBe(2);
    expect(t.belum).toEqual([r.order[1]]);
    expect(markCard(r, 'belum')).toBe(r); // nothing after the last card
  });
  it('keeps book order when not shuffled, and undo forgets the last mark', () => {
    let r = newCardReview(['a', 'b', 'c'], false);
    expect(r.order).toEqual(['a', 'b', 'c']);
    r = markCard(r, 'belum');
    r = undoCard(r);
    expect(r.i).toBe(0);
    expect(r.marks).toEqual({});
    expect(undoCard(r)).toBe(r);
  });
});

describe('exam pass mark', () => {
  it('passes at 80% of the whole deck, counting unanswered words as wrong', () => {
    expect(examPassed(8, 10)).toBe(true);
    expect(examPassed(7, 10)).toBe(false);
    expect(examPassed(41, 52)).toBe(false); // 78.8%
    expect(examPassed(42, 52)).toBe(true);
    expect(examPassed(0, 0)).toBe(false);
  });
});
