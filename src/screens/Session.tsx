import { useEffect, useRef, useState } from 'react';
import { X, Timer, CheckCircle } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { composeSession, interleave, writingChars, type Mode, type SessionItem } from '../lib/session';
import { grammarExercise, wordExercise, reorderEx, fillEx, sentencesFor, rand, type Exercise } from '../lib/exercises';
import { introduceWord, logError, mastery, review, ensureGrammar, resolveErrors, progress } from '../lib/srs';
import { db } from '../lib/db';
import { getSettings } from '../lib/settings';
import { go } from '../lib/router';
import { stopSpeech } from '../lib/speech';
import { ERROR_LABEL, type ErrorKind, type Trace } from '../lib/types';
import { ExerciseView, type ExResult } from '../components/ExerciseView';
import { adaptList, adaptNoWriting } from '../lib/hafal';
import { Empty, Hz } from '../components/ui';

const MODE_LABEL: Record<string, string> = { today: 'Sesi hari ini', quick: 'Ulang cepat', weak: 'Fokus kelemahan', vocab: 'Penguasaan kosakata', grammar: 'Latihan grammar', mix: 'Campuran', 'lesson-check': 'Cek bab', words: 'Latihan kata pilihan' };

/** Build a session for explicit word ids (from the reader or a word card). */
function wordsSession(ids: string[]): SessionItem[] {
  const c = content();
  const items: SessionItem[] = [];
  for (const id of ids) {
    const w = c.wordById.get(id);
    if (!w || w.lesson === 'W') continue;
    const step = progress().words.get(id)?.step ?? 0;
    for (const t of ['R', 'P', 'T'] as Trace[]) items.push(wordExercise(w, t, step));
    const ss = sentencesFor(id);
    if (ss.length) { const f = fillEx(rand(ss), id); if (f) items.push(f); }
  }
  return interleave(items).slice(0, 30);
}

export function Session({ query }: { query: URLSearchParams }) {
  const minutes = (Number(query.get('len')) || getSettings().sessionMinutes) as 5 | 10 | 15;
  const mode = (query.get('mode') ?? (query.get('words') ? 'words' : query.get('grammar') ? 'grammar' : 'today')) as Mode | 'words';
  const [items, setItems] = useState<SessionItem[] | null>(null);
  const [i, setI] = useState(0);
  const [stats, setStats] = useState({ answered: 0, correct: 0, errors: {} as Partial<Record<ErrorKind, number>> });
  const [overrides, setOverrides] = useState(3);
  const [ended, setEnded] = useState(false);
  const [promoted, setPromoted] = useState<string[]>([]);
  const started = useRef(Date.now());
  const [now, setNow] = useState(Date.now());
  const before = useRef(new Map<string, string>());
  const timed = mode !== 'words' && !query.get('grammar');

  useEffect(() => {
    (async () => {
      let list: SessionItem[];
      if (mode === 'words') list = wordsSession((query.get('words') ?? '').split(',').filter(Boolean));
      else if (query.get('grammar')) {
        const g = content().grammarById.get(query.get('grammar')!);
        if (g) await ensureGrammar(g.id);
        list = g ? Array.from({ length: 6 }, () => grammarExercise(g)) : [];
        const ss = content().sentences.filter(s => s.src === `g:${g?.id}`);
        if (g && ss.length) list.push(reorderEx(rand(ss), g.id));
        list = dedupe(list);
      } else {
        const lessons = query.get('lessons')?.split(',').map(Number);
        list = (await composeSession(minutes, mode as Mode, { lessons })).items;
      }
      for (const it of list) if (it.kind !== 'intro' && (it as Exercise).word) before.current.set((it as Exercise).word!.id, mastery((it as Exercise).word!.id));
      setItems(adaptList(list));
      started.current = Date.now();
    })();
    return () => stopSpeech();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const elapsed = (now - started.current) / 1000;
  const timeUp = timed && elapsed >= minutes * 60;

  const finishSession = async () => {
    stopSpeech();
    const p: string[] = [];
    for (const [id, m] of before.current) if (m !== 'dikuasai' && mastery(id) === 'dikuasai') p.push(id);
    setPromoted(p);
    setEnded(true);
    await db.sessions.add({ at: Date.now(), minutes: Math.round(elapsed / 60), mode, answered: stats.answered, correct: stats.correct, promoted: p }).catch(() => {});
  };

  const next = async (r: ExResult | null) => {
    const item = items![i];
    if (item.kind === 'intro') {
      await introduceWord(item.word, { writing: writingChars(item.word) });
    } else if (r) {
      const ex = item as Exercise;
      if (ex.trace !== 'X') {
        if (ex.trace === 'G') await ensureGrammar(ex.itemId);
        await review(ex.itemId, ex.trace, r.rating, { ex: ex.kind, correct: r.correct, toneOk: r.toneOk });
        // a correct sentence or tone answer also supports the word's other traces lightly: not modelled, kept simple
      }
      if (r.errorKind) await logError(r.errorKind, ex.itemId, ex.kind);
      else if (r.correct && r.rating >= 3) await resolveErrors(ex.itemId);
      if (r.overridden) setOverrides(o => o - 1);
      setStats(s => ({ answered: s.answered + 1, correct: s.correct + (r.correct ? 1 : 0), errors: r.errorKind ? { ...s.errors, [r.errorKind]: (s.errors[r.errorKind] ?? 0) + 1 } : s.errors }));
      // wrong answers come back once later in the session
      if (!r.correct && items!.length - i > 3) {
        const again: Exercise | null = ex.word && ex.trace !== 'X' && ex.trace !== 'G' && ex.trace !== 'W' ? wordExercise(ex.word, ex.trace as Trace, 0) : null;
        const again2 = again ? adaptNoWriting(again) : null;
        if (again2) setItems(list => { const l = list!.slice(); l.splice(Math.min(l.length, i + 4), 0, again2); return l; });
      }
    }
    if (i + 1 >= items!.length || (timeUp && item.kind !== 'intro')) finishSession();
    else setI(i + 1);
  };

  if (!items) return <div className="zl-page zl-page--narrow"><p className="zl-muted">Menyusun sesi…</p></div>;
  if (!items.length) return (
    <div className="zl-page zl-page--narrow">
      <Empty icon={<CheckCircle size={20} />} title="Tidak ada yang perlu diulang sekarang.">
        <p>Semua kata yang sudah dikenalkan belum jatuh tempo. Coba tambah kata baru dari Belajar per Bab, atau baca sebuah teks.</p>
        <div className="zl-row-flex zl-gap-2" style={{ marginTop: 12 }}><a className="zl-btn zl-btn--primary" href="#/lesson/1">Belajar per Bab</a><a className="zl-btn zl-btn--secondary" href="#/read">Baca</a></div>
      </Empty>
    </div>
  );
  if (ended) return <Summary stats={stats} promoted={promoted} minutes={Math.max(1, Math.round(elapsed / 60))} mode={mode} />;

  const progressPct = timed ? Math.min(100, (elapsed / (minutes * 60)) * 100) : (i / items.length) * 100;
  const left = Math.max(0, minutes * 60 - elapsed);
  return (
    <div className="zl-session">
      <div className="zl-session__bar">
        <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => { if (stats.answered === 0 || confirm('Akhiri sesi sekarang? Jawaban yang sudah diberikan tetap tersimpan.')) finishSession(); }}><X size={16} />Akhiri</button>
        <span className="zl-session__mode body-s zl-muted">{MODE_LABEL[mode] ?? mode}</span>
        <span className="zl-row-flex zl-gap-1 body-s zl-muted zl-num" aria-label="Sisa waktu">{timed ? <><Timer size={14} />{Math.floor(left / 60)}:{String(Math.floor(left % 60)).padStart(2, '0')}</> : `${i + 1} / ${items.length}`}</span>
      </div>
      <div className="zl-progress zl-session__progress" role="progressbar" aria-valuenow={Math.round(progressPct)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progressPct}%` }} /></div>
      {timeUp && <p className="zl-session__timeup body-s">Waktu habis — selesaikan soal ini, sisanya kembali ke antrian tanpa penalti.</p>}
      <ExerciseView key={items[i].key} item={items[i]} onNext={next} overridesLeft={overrides} />
    </div>
  );
}

function dedupe(list: SessionItem[]) {
  const seen = new Set<string>();
  return list.filter(x => { const k = x.kind + (x as Exercise).prompt + (x as Exercise).answer; if (seen.has(k)) return false; seen.add(k); return true; });
}

function Summary({ stats, promoted, minutes, mode }: { stats: { answered: number; correct: number; errors: Partial<Record<ErrorKind, number>> }; promoted: string[]; minutes: number; mode: string }) {
  const c = content();
  const topErr = Object.entries(stats.errors).sort((a, b) => b[1] - a[1])[0];
  const [week, setWeek] = useState(0);
  useEffect(() => {
    db.sessions.where('at').above(Date.now() - 7 * 86400e3).toArray().then(rows => setWeek(new Set(rows.map(r => new Date(r.at).toDateString())).size)).catch(() => {});
  }, []);
  const suggestion = topErr ? ({ nada: 'Fokus Kelemahan dengan latihan nada', hanzi: 'Penguasaan Kosakata (hanzi mirip)', homofon: 'Fokus Kelemahan (homofon)', classifier: 'Fokus Kelemahan (kata satuan)', urutan: 'Latihan Grammar (urutan kata)', pola: 'Latihan Grammar', arti: 'Ulang Cepat besok pagi' } as Record<string, string>)[topErr[0]] : 'Sesi 10 menit besok';
  return (
    <div className="zl-page zl-page--narrow zl-summary">
      <p className="zl-eyebrow">{minutes} menit · {stats.answered} soal · {stats.answered ? Math.round((stats.correct / stats.answered) * 100) : 0}% benar</p>
      <h1 className="display-l">做得好！</h1>
      <ul className="zl-summary__lines">
        <li><span className="zl-eyebrow">Naik ke tinta</span><span>{promoted.length ? promoted.map(id => c.wordById.get(id)).filter(Boolean).map(w => <Hz key={w!.id} t={w!.f[0]} className="zl-summary__ink" />) : 'Belum ada kata yang naik ke Dikuasai kali ini — kata butuh beberapa hari untuk menjadi tinta.'}</span></li>
        <li><span className="zl-eyebrow">Kesalahan terbesar</span><span>{topErr ? `${ERROR_LABEL[topErr[0] as ErrorKind]} (${topErr[1]}×)` : 'Tidak ada kesalahan yang menonjol.'}</span></li>
        <li><span className="zl-eyebrow">Saran sesi berikutnya</span><span>{suggestion}</span></li>
      </ul>
      <p className="body-s zl-muted">Minggu ini kamu belajar {week} dari 7 hari.</p>
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <a className="zl-btn zl-btn--primary zl-btn--lg" href="#/">Kembali ke Hari ini</a>
        {mode === 'today' && <button className="zl-btn zl-btn--secondary zl-btn--lg" onClick={() => go(`/session?len=5&r=${Date.now()}`)}>Tambah 5 menit</button>}
        <a className="zl-btn zl-btn--ghost zl-btn--lg" href="#/read">Baca sesuatu</a>
      </div>
    </div>
  );
}
