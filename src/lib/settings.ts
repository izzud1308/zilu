import { useSyncExternalStore } from 'react';
import { db } from './db';

export type Settings = {
  script: 'trad' | 'simp';
  pinyin: boolean; // reader pinyin ruby
  translation: boolean; // reader sentence translation
  status: boolean; // pencil / highlighter marks in texts
  toneColors: boolean;
  hanziFont: 'serif' | 'sans' | 'kai';
  readerSize: number; // 20..36
  speechRate: 0.6 | 0.8 | 1;
  voiceURI?: string;
  sessionMinutes: 5 | 10 | 15;
  newPerDay: number;
  currentLesson: number; // furthest lesson studied (placement)
  classLesson?: number; // "Hari ini di kelas"
  classUntil?: number;
  onboarded: boolean;
  motion: 'system' | 'reduce';
  lastBackup?: number;
  noWriting: boolean; // "tanpa tulis": no typed answers or stroke writing; choices and taps only
};

export const DEFAULTS: Settings = {
  script: 'trad',
  pinyin: true,
  translation: false,
  status: true,
  toneColors: true,
  hanziFont: 'serif',
  readerSize: 26,
  speechRate: 0.8,
  sessionMinutes: 10,
  newPerDay: 12,
  currentLesson: 0,
  onboarded: false,
  motion: 'system',
  noWriting: false,
};

let current: Settings = { ...DEFAULTS, readerSize: typeof window !== 'undefined' && window.innerWidth < 768 ? 28 : 26 };
const listeners = new Set<() => void>();

function apply(s: Settings) {
  const r = document.documentElement;
  r.dataset.hanziFont = s.hanziFont;
  r.dataset.tones = s.toneColors ? 'on' : 'off';
  r.dataset.script = s.script;
  r.dataset.motion = s.motion;
  r.lang = 'id';
  r.style.setProperty('--reader-size', `${s.readerSize}px`);
}

export async function initSettings() {
  try {
    const row = await db.kv.get('settings');
    if (row) current = { ...current, ...(row.value as Partial<Settings>) };
  } catch { /* storage unavailable: keep defaults */ }
  apply(current);
  listeners.forEach(l => l());
}

export function getSettings() {
  return current;
}

export function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  apply(current);
  listeners.forEach(l => l());
  db.kv.put({ key: 'settings', value: current }).catch(() => {});
}

export function useSettings(): Settings {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
}
