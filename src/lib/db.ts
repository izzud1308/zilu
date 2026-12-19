import Dexie, { type EntityTable } from 'dexie';
import type { ErrorKind, Trace } from './types';

/** FSRS card stored with dates as epoch ms. */
export type StoredCard = {
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: number;
};

export type TraceRow = {
  key: string; // `${itemId}|${trace}`
  itemId: string; // word id or grammar id (g…)
  trace: Trace | 'G';
  card: StoredCard;
  toneStreak?: number;
  updatedAt: number;
};

export type WordRow = {
  wordId: string;
  introducedAt: number;
  lookups: number;
  lastLookup?: number;
  step: number; // exercise ladder position 0..3
};

export type ReviewRow = {
  id?: number;
  itemId: string;
  trace: string;
  rating: number;
  correct: boolean;
  ex: string;
  at: number;
  ms?: number;
};

export type ErrorRow = { id?: number; kind: ErrorKind; itemId: string; detail?: string; at: number; resolved?: boolean };
export type TextRow = { textId: string; opened: number; completedAt?: number; score?: number; lookups: number; lastLine?: number };
export type FlagRow = { id?: number; textId: string; line: number; zh: string; note?: string; at: number };
export type SessionRow = { id?: number; at: number; minutes: number; mode: string; answered: number; correct: number; promoted: string[] };
export type KV = { key: string; value: unknown };

export class ZiluDB extends Dexie {
  traces!: EntityTable<TraceRow, 'key'>;
  words!: EntityTable<WordRow, 'wordId'>;
  reviews!: EntityTable<ReviewRow, 'id'>;
  errors!: EntityTable<ErrorRow, 'id'>;
  texts!: EntityTable<TextRow, 'textId'>;
  flags!: EntityTable<FlagRow, 'id'>;
  sessions!: EntityTable<SessionRow, 'id'>;
  kv!: EntityTable<KV, 'key'>;

  constructor(name = 'zilu') {
    super(name);
    this.version(1).stores({
      traces: 'key, itemId, trace, card.due',
      words: 'wordId, introducedAt',
      reviews: '++id, itemId, at',
      errors: '++id, kind, itemId, at',
      texts: 'textId, completedAt',
      flags: '++id, textId',
      sessions: '++id, at',
      kv: 'key',
    });
  }
}

export const db = new ZiluDB();

export const TABLES = ['traces', 'words', 'reviews', 'errors', 'texts', 'flags', 'sessions', 'kv'] as const;

export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
