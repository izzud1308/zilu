import { useEffect, useState } from 'react';
import { Gear, DownloadSimple, Flag } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { useProgress, mastery, forecastDue, traceKey } from '../lib/srs';
import { db, type FlagRow, type SessionRow } from '../lib/db';
import { downloadBackup } from '../lib/backup';
import { go } from '../lib/router';
import { ERROR_LABEL, TRACE_LABEL, type ErrorKind, type Trace } from '../lib/types';
import { Hz, pct, useZh } from '../components/ui';
import { lessonMastery } from './Today';

export function Me() {
  const c = content();
  const prog = useProgress();
  const z = useZh();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [flags, setFlags] = useState<FlagRow[]>([]);
  const [reviews, setReviews] = useState(0);
  const [textsDone, setTextsDone] = useState(0);
  useEffect(() => {
    db.sessions.toArray().then(setSessions).catch(() => {});
    db.flags.toArray().then(setFlags).catch(() => {});
    db.reviews.count().then(setReviews).catch(() => {});
    db.texts.filter(t => !!t.completedAt).count().then(setTextsDone).catch(() => {});
  }, []);
  const words = c.words.filter(w => w.lesson !== 'W');
  let ink = 0, pencil = 0;
  for (const w of words) { const m = mastery(w.id); if (m === 'dikuasai') ink++; else if (m === 'sedang') pencil++; }
  const fc = forecastDue(14);
  const max = Math.max(1, ...fc);
  const errCounts = prog.errors.reduce((acc, e) => { acc[e.kind] = (acc[e.kind] ?? 0) + 1; return acc; }, {} as Record<string, number>);
  const traces: Trace[] = ['R', 'P', 'A', 'T', 'W'];
  const traceAvg = traces.map(t => {
    const rows = [...prog.traces.values()].filter(r => r.trace === t && r.card.reps > 0);
    return { t, n: rows.length, strong: rows.filter(r => r.card.stability >= 21).length };
  });
  const days7 = new Set(sessions.filter(s => s.at > Date.now() - 7 * 86400e3).map(s => new Date(s.at).toDateString())).size;
  const minutes = sessions.reduce((n, s) => n + s.minutes, 0);
  const grammarSeen = c.grammar.filter(g => prog.traces.has(traceKey(g.id, 'G'))).length;
  return (
    <div className="zl-page">
      <header className="zl-pagehead zl-gap-4 zl-wrap" style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <div className="zl-grow"><p className="zl-eyebrow">Progres</p><h1 className="display-l">我的路</h1></div>
        <a href="#/settings" className="zl-btn zl-btn--secondary"><Gear size={16} />Pengaturan</a>
        <button className="zl-btn zl-btn--secondary" onClick={downloadBackup}><DownloadSimple size={16} />Ekspor progres</button>
      </header>
      <section className="zl-statrow">
        <div className="zl-stat"><span className="zl-eyebrow">Tinta</span><span className="display-m zl-num">{ink}</span><span className="body-s zl-faint">kata dikuasai dari {words.length}</span></div>
        <div className="zl-stat"><span className="zl-eyebrow">Pensil</span><span className="display-m zl-num">{pencil}</span><span className="body-s zl-faint">sedang dipelajari</span></div>
        <div className="zl-stat"><span className="zl-eyebrow">Minggu ini</span><span className="display-m zl-num">{days7}/7</span><span className="body-s zl-faint">hari belajar</span></div>
        <div className="zl-stat"><span className="zl-eyebrow">Bacaan</span><span className="display-m zl-num">{textsDone}</span><span className="body-s zl-faint">dari {c.texts.length} selesai</span></div>
        <div className="zl-stat"><span className="zl-eyebrow">Jawaban</span><span className="display-m zl-num">{reviews}</span><span className="body-s zl-faint">{minutes} menit sesi</span></div>
        <div className="zl-stat"><span className="zl-eyebrow">Pola</span><span className="display-m zl-num">{grammarSeen}/{c.grammar.length}</span><span className="body-s zl-faint">sudah dilatih</span></div>
      </section>
      <div className="zl-me__grid">
        <section className="zl-panel">
          <div className="zl-panel__head"><span className="zl-panel__title">Per bab</span></div>
          <div className="zl-list">
            {c.book.lessons.map(l => { const m = lessonMastery(l.n); return (
              <a key={l.n} href={`#/lesson/${l.n}`} className="zl-row">
                <span className="zl-num title-s" style={{ width: 24 }}>{l.n}</span>
                <span className="zl-zh zl-grow">{z(l.zh)}</span>
                <span className="zl-stackbar" title={`${pct(m.m)} tinta, ${pct(m.s)} pensil`}><span className="is-ink" style={{ width: pct(m.m) }} /><span className="is-pencil" style={{ width: pct(m.s) }} /></span>
                <span className="body-s zl-faint zl-num" style={{ width: 44, textAlign: 'right' }}>{pct(m.m)}</span>
              </a>
            ); })}
          </div>
        </section>
        <section className="zl-panel zl-panel--pad zl-stack zl-gap-3">
          <p className="title-s">Jejak ingatan</p>
          <p className="body-s zl-muted">Jumlah ingatan yang sudah dilatih dan yang sudah kuat (bertahan lebih dari 21 hari).</p>
          {traceAvg.map(x => (
            <div key={x.t} className="zl-meter"><span className="zl-meter__label">{TRACE_LABEL[x.t]}</span><span className="zl-meter__bar"><span style={{ width: x.n ? pct(x.strong / x.n) : '0%' }} /></span><span className="zl-meter__val">{x.strong}/{x.n}</span></div>
          ))}
          <p className="title-s" style={{ marginTop: 12 }}>Ulangan 14 hari ke depan</p>
          <div className="zl-forecast" role="img" aria-label="Perkiraan ulangan per hari">
            {fc.map((v, i) => <span key={i} className="zl-forecast__bar" title={`${i === 0 ? 'Hari ini' : `+${i} hari`}: ${v}`}><span style={{ height: `${(v / max) * 100}%` }} /><em className="zl-num">{v || ''}</em></span>)}
          </div>
        </section>
        <section className="zl-panel zl-panel--pad zl-stack zl-gap-3">
          <p className="title-s">Kesalahan menurut jenis (60 hari, belum teratasi)</p>
          {Object.keys(errCounts).length ? (Object.entries(errCounts) as [ErrorKind, number][]).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
            <div key={k} className="zl-row-flex zl-gap-2"><span className="zl-grow body">{ERROR_LABEL[k]}</span><span className="zl-badge zl-badge--outline zl-num">{n}</span></div>
          )) : <p className="body-s zl-faint">Belum ada kesalahan tercatat.</p>}
          {Object.keys(errCounts).length > 0 && <button className="zl-btn zl-btn--primary" style={{ alignSelf: 'flex-start' }} onClick={() => go('/session?mode=weak&len=10')}>Latih kelemahan</button>}
          <p className="body-s zl-muted">Kata yang paling sering salah:</p>
          <div className="zl-row-flex zl-gap-2 zl-wrap">{[...new Set(prog.errors.map(e => e.itemId))].slice(-12).reverse().map(id => { const w = c.wordById.get(id); const g = c.grammarById.get(id); return w ? <a key={id} className="zl-chip" href={`#/dict/word/${encodeURIComponent(id)}`}><Hz t={w.f[0]} /></a> : g ? <a key={id} className="zl-chip" href={`#/dict/grammar/${id}`}>{g.title}</a> : null; })}</div>
        </section>
        <section className="zl-panel zl-panel--pad zl-stack zl-gap-3">
          <p className="title-s"><Flag size={14} /> Kalimat ditandai “aneh”</p>
          {flags.length ? flags.map(f => <div key={f.id} className="body-s"><Hz t={f.zh} /> <span className="zl-faint">({f.textId}{f.note ? ` · ${f.note}` : ''})</span></div>) : <p className="body-s zl-faint">Belum ada. Tandai kalimat yang terasa tidak alami dengan ikon bendera di pembaca; daftar ini ikut diekspor.</p>}
        </section>
      </div>
    </div>
  );
}
