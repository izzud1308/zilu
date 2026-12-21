// Export / import of all local progress as one JSON file.
import { db, TABLES } from './db';
import { initProgress } from './srs';
import { initSettings, setSettings } from './settings';
import { initHafal } from './hafal';

export const BACKUP_FORMAT = 'zilu-progress';
export const BACKUP_VERSION = 1;

export async function exportProgress(): Promise<Blob> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  const payload = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
  return new Blob([JSON.stringify(payload)], { type: 'application/json' });
}

export async function downloadBackup() {
  const blob = await exportProgress();
  const a = document.createElement('a');
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  a.href = URL.createObjectURL(blob);
  a.download = `zilu-progres-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  setSettings({ lastBackup: Date.now() });
}

export type ImportResult = { ok: true; counts: Record<string, number> } | { ok: false; error: string };

export async function importProgress(file: File, mode: 'replace' | 'merge' = 'replace'): Promise<ImportResult> {
  let parsed: { format?: string; version?: number; data?: Record<string, unknown[]> };
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return { ok: false, error: 'File bukan JSON yang valid.' };
  }
  if (parsed.format !== BACKUP_FORMAT || !parsed.data) return { ok: false, error: 'File ini bukan cadangan progres 字路.' };
  if ((parsed.version ?? 0) > BACKUP_VERSION) return { ok: false, error: 'Cadangan dibuat oleh versi 字路 yang lebih baru.' };
  const counts: Record<string, number> = {};
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = (parsed.data![t] ?? []) as object[];
      if (mode === 'replace') await db.table(t).clear();
      if (rows.length) await db.table(t).bulkPut(rows);
      counts[t] = rows.length;
    }
  });
  await initSettings();
  await initProgress();
  await initHafal();
  return { ok: true, counts };
}

export async function resetProgress() {
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) await db.table(t).clear();
  });
  await initSettings();
  await initProgress();
  await initHafal();
}
