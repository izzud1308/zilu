import { useSyncExternalStore } from 'react';
import type { Book, CharInfo, Grammar, Name, Phonetics, Sentence, Text, TextMeta, Word } from './types';

const BASE = import.meta.env.BASE_URL + 'content/';

export type BookData = {
  book: Book;
  words: Word[];
  wordById: Map<string, Word>;
  byForm: Map<string, Word[]>; // trad and simplified forms → entries
  names: Name[];
  grammar: Grammar[];
  grammarById: Map<string, Grammar>;
  chars: Record<string, CharInfo>;
  texts: TextMeta[];
  phonetics: Phonetics;
  sentences: Sentence[];
  s2t: Map<string, string>; // simplified char → traditional char (from the lexicon)
  topics: Topic[]; // themes for Hafal "per tema"
};

export type Topic = { id: string; title: string; zh: string; words: string[] };

type State = { status: 'loading' | 'ready' | 'error'; data?: BookData; error?: string };
let state: State = { status: 'loading' };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(BASE + path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json() as Promise<T>;
}

export async function loadContent(bookId?: string) {
  try {
    const manifest = await getJson<{ books: { id: string }[] }>('manifest.json');
    const id = bookId ?? manifest.books[0].id;
    const [book, words, names, grammar, chars, texts, phonetics, sentences, topics] = await Promise.all([
      getJson<Book>(`${id}/book.json`),
      getJson<Word[]>(`${id}/lexicon.json`),
      getJson<Name[]>(`${id}/names.json`),
      getJson<Grammar[]>(`${id}/grammar.json`),
      getJson<Record<string, CharInfo>>(`${id}/chars.json`),
      getJson<TextMeta[]>(`${id}/texts/index.json`),
      getJson<Phonetics>(`${id}/phonetics.json`),
      getJson<Sentence[]>(`${id}/sentences.json`),
      getJson<Topic[]>(`${id}/topics.json`).catch(() => [] as Topic[]),
    ]);
    const s2t = new Map<string, string>();
    for (const [c, info] of Object.entries(chars)) if (info.s) s2t.set(info.s, c);
    const wordById = new Map(words.map(w => [w.id, w]));
    const byForm = new Map<string, Word[]>();
    for (const w of words) for (const f of [...w.f, ...w.fs]) {
      if (!byForm.has(f)) byForm.set(f, []);
      const list = byForm.get(f)!;
      if (!list.includes(w)) list.push(w);
    }
    state = {
      status: 'ready',
      data: { book, words, wordById, byForm, names, grammar, grammarById: new Map(grammar.map(g => [g.id, g])), chars, texts, phonetics, sentences, s2t, topics },
    };
  } catch (e) {
    state = { status: 'error', error: String(e) };
  }
  emit();
}

export function useContent(): State {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => state,
  );
}

/** Data accessor for code that runs only after content is ready. */
export function content(): BookData {
  if (!state.data) throw new Error('content not loaded');
  return state.data;
}

const textCache = new Map<string, Promise<Text>>();
export function loadText(id: string): Promise<Text> {
  const bookId = state.data?.book.id ?? 'shidai-1';
  if (!textCache.has(id)) textCache.set(id, getJson<Text>(`${bookId}/texts/${id}.json`));
  return textCache.get(id)!;
}

export function strokeUrl(ch: string) {
  return `${BASE}${state.data?.book.id ?? 'shidai-1'}/strokes/${ch}.json`;
}

/** Words introduced in lessons ≤ n (instructions excluded). */
export function wordsUpTo(n: number) {
  return content().words.filter(w => w.lesson !== 'W' && (w.lesson as number) <= n);
}

export const isLessonWord = (w: Word) => w.lesson !== 'W';
