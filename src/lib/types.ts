export type Lesson = { n: number; zh: string; id: string; theme: string };

export type Book = {
  id: string;
  title: string;
  titleEn: string;
  variant: string;
  description: string;
  lessons: Lesson[];
  counts: { words: number; grammar: number; texts: number; chars: number };
};

export type Word = {
  id: string;
  lesson: number | 'W';
  f: string[]; // traditional forms
  fs: string[]; // simplified forms
  py: string[];
  tones: number[][];
  ps: string[][]; // per form, per syllable, tone-marked
  arti: string;
  cls: string;
  src: string;
  m?: string[];
  ol?: number;
  note?: string;
  uses: number;
};

export type Name = { zh: string; zhs: string; py: string; arti: string; lesson: number };

export type Tok = {
  t: string;
  ts?: string;
  p?: 1; // punctuation
  x?: 1; // unknown
  py?: string[];
  tn?: number[];
  w?: string; // word id
  n?: 1; // name
  mo?: 1; // morpheme of a split word
  nw?: 1; // new word declared by an expanded text
  alt?: string[];
};

export type Line = {
  s?: string;
  zh: string;
  zhs: string;
  id: string;
  gloss?: Record<string, string>;
  tokens: Tok[];
};

export type Question = {
  type: 'tf' | 'mc' | 'short' | 'order';
  q: string;
  zh?: boolean;
  options?: string[];
  a: string | boolean | string[];
  accept?: string[];
};

export type TextMeta = {
  id: string;
  lesson: number;
  title: string;
  titleS: string;
  titleId: string;
  genre: string;
  level: number;
  mode: 'strict' | 'expanded';
  grammar: string[];
  baru: Record<string, string>;
  chars: number;
  series?: string;
  note?: string;
  lines: number;
};

export type Text = Omit<TextMeta, 'lines'> & { lines: Line[]; questions: Question[] };

export type GrammarExample = { zh: string; id: string; tokens?: Tok[] };
export type GrammarDrill =
  | { type: 'susun'; kata: string[]; jawab: string }
  | { type: 'isi'; soal: string; pilihan?: string[]; jawab: string }
  | { type: 'ubah'; soal: string; jawab: string }
  | { type: 'koreksi'; soal: string; jawab: string };

export type Grammar = {
  id: string;
  lesson: number;
  title: string;
  pattern: string[];
  fungsi: string;
  penjelasan: string;
  contoh: GrammarExample[];
  bandingkan?: string;
  kesalahan?: { salah: string; benar: string; alasan: string }[];
  drill: GrammarDrill[];
  match?: string;
};

export type CharInfo = {
  s?: string;
  r?: string;
  d?: string;
  def?: string;
  w?: number;
  first?: number;
  stroke: 0 | 1;
  sStroke?: 1;
  poly?: 1;
};

export type Phonetics = {
  polyphones: { c: string; r: { py: string; words: string[] }[] }[];
  minimalPairs: { base: string; groups: { py: string; ids: string[] }[] }[];
  homophones: { py: string; ids: string[] }[];
  confusables: { chars: string[]; note: string }[];
};

export type Trace = 'R' | 'P' | 'A' | 'T' | 'W';
export const TRACES: Trace[] = ['R', 'P', 'A', 'T', 'W'];
export const TRACE_LABEL: Record<Trace, string> = { R: 'Arti', P: 'Hanzi', A: 'Bunyi', T: 'Nada', W: 'Tulis' };

export type Mastery = 'baru' | 'sedang' | 'dikuasai';

export type ErrorKind = 'nada' | 'hanzi' | 'homofon' | 'classifier' | 'urutan' | 'pola' | 'arti';
export const ERROR_LABEL: Record<ErrorKind, string> = {
  nada: 'Nada', hanzi: 'Hanzi mirip', homofon: 'Homofon', classifier: 'Kata satuan', urutan: 'Urutan kata', pola: 'Pola grammar', arti: 'Arti',
};

export type Sentence = { id: string; lesson: number; zh: string; zhs: string; tr: string; tokens: Tok[]; src: string; mode?: string };
