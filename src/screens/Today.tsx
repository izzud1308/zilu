import { useEffect, useState } from 'react';
import { ArrowRight, BookOpenText, Cards, ChalkboardTeacher, DownloadSimple, Lightning, Target, WarningCircle } from '@phosphor-icons/react';
import { weakWords } from '../lib/hafal';
import { content } from '../lib/content';
import { useSettings, setSettings } from '../lib/settings';
import { dueRows, mastery, retrievability, traceKey, useProgress, introducedToday } from '../lib/srs';
import { BACKLOG_LIMIT, readability } from '../lib/session';
import { db, type TextRow } from '../lib/db';
import { go } from '../lib/router';
import { downloadBackup } from '../lib/backup';
import { hasTaiwanVoice, speechAvailable } from '../lib/speech';
import { Hz, Py, Ring, Seg, pct, wordPy, useZh } from '../components/ui';

export function lessonMastery(n: number) {
  const ws = content().words.filter(w => w.lesson === n);
  if (!ws.length) return { m: 0, s: 0, total: 0 };
  let m = 0, s = 0;
  for (const w of ws) { const x = mastery(w.id); if (x === 'dikuasai') m++; else if (x === 'sedang') s++; }
  return { m: m / ws.length, s: s / ws.length, total: ws.length };
}

export function Today() {
  const c = content();
  const set = useSettings();
  const prog = useProgress();
  const z = useZh();
  const due = dueRows();
  const [recent, setRecent] = useState<TextRow[]>([]);
  const [voiceWarn, setVoiceWarn] = useState(false);
  useEffect(() => { db.texts.orderBy('textId').toArray().then(r => setRecent(r.sort((a, b) => b.opened - a.opened).slice(0, 3))).catch(() => {}); }, []);
  useEffect(() => { const t = setTimeout(() => setVoiceWarn(speechAvailable() && !hasTaiwanVoice()), 1200); return () => clearTimeout(t); }, []);

  const words = c.words.filter(w => w.lesson !== 'W');
  const known = words.filter(w => prog.words.has(w.id)).length;
  const now = new Date();
  // words close to being forgotten: introduced, meaning retrievability lowest
  const fading = [...prog.words.keys()].map(id => ({ id, r: prog.traces.get(traceKey(id, 'R')) })).filter(x => x.r && x.r.card.reps > 0)
    .map(x => ({ id: x.id, p: retrievability(x.r!, now) })).filter(x => x.p < 0.93).sort((a, b) => a.p - b.p).slice(0, 6);
  const studied = c.grammar.filter(g => prog.traces.has(traceKey(g.id, 'G')));
  const weekPattern = studied.length ? studied[studied.length - 1] : c.grammar.find(g => g.lesson === Math.max(1, set.currentLesson));
  const classActive = set.classLesson !== undefined && (set.classUntil ?? 0) > Date.now();
  const backupDue = known > 20 && (!set.lastBackup || Date.now() - set.lastBackup > 7 * 86400e3);
  void prog.version;
  const weakCount = weakWords(20).length;

  return (
    <div className="zl-page zl-today">
      <section className="zl-today__hero">
        <div className="zl-today__start">
          <p className="zl-eyebrow">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="display-xl">今天讀什麼？</h1>
          <p className="body-l zl-muted">{due.length ? <><b className="zl-num" style={{ color: 'var(--text-primary)' }}>{due.length}</b> ingatan jatuh tempo hari ini{due.length > BACKLOG_LIMIT ? ' — kata baru ditunda sampai tumpukan ulangan di bawah 80.' : '.'}</> : known ? 'Tidak ada ulangan yang jatuh tempo. Sesi hari ini akan menambah kata baru dan bacaan.' : 'Mulai dengan sesi pertama: kata baru dikenalkan sedikit demi sedikit.'} {introducedToday() > 0 && <span className="zl-faint">{introducedToday()} kata baru hari ini.</span>}</p>
          <div className="zl-today__cta">
            <button className="zl-btn zl-btn--primary zl-btn--xl" onClick={() => go(`/session?len=${set.sessionMinutes}`)}>Mulai sesi<ArrowRight size={18} /></button>
            <Seg label="Durasi sesi" value={set.sessionMinutes} onChange={v => setSettings({ sessionMinutes: v })} options={[{ value: 5, label: '5 mnt' }, { value: 10, label: '10 mnt' }, { value: 15, label: '15 mnt' }]} />
          </div>
          <div className="zl-row-flex zl-gap-2 zl-wrap">
            <a className="zl-chip" href="#/session?mode=quick&len=5"><Lightning size={14} />Ulang cepat</a>
            <a className="zl-chip" href={`#/lesson/${Math.min(8, Math.max(0, set.classLesson ?? set.currentLesson))}`}><ChalkboardTeacher size={14} />Belajar per Bab</a>
            <a className="zl-chip" href="#/hafal"><Cards size={14} />Hafal Hanzi</a>
            <a className="zl-chip" href="#/read"><BookOpenText size={14} />Imersi bacaan</a>
          </div>
          {weakCount > 0 && <p className="body-s zl-muted"><Target size={14} style={{ verticalAlign: '-2px' }} /> {weakCount} kata hampir lupa atau sering salah — <a className="zl-link" href="#/hafal/lemah/kartu">ulang 3 menit</a></p>}
          <ClassToday active={classActive} />
          {(voiceWarn || backupDue) && (
            <div className="zl-stack zl-gap-2">
              {voiceWarn && <p className="zl-notice body-s"><WarningCircle size={16} />Browser ini tidak punya suara zh-TW. Audio memakai suara Mandarin lain; nadanya bisa sedikit berbeda dari pelafalan Taiwan.</p>}
              {backupDue && <p className="zl-notice body-s"><DownloadSimple size={16} />Progres hanya tersimpan di perangkat ini. <button className="zl-link" onClick={downloadBackup}>Unduh cadangan</button> mingguan supaya aman.</p>}
            </div>
          )}
        </div>
        <div className="zl-panel zl-chapmap" aria-label="Peta bab">
          <div className="zl-panel__head"><span className="zl-panel__title">Peta bab</span><span className="zl-faint body-s zl-num">{known}/{words.length} kata dikenalkan</span></div>
          <ol className="zl-chapmap__grid">
            {c.book.lessons.map(l => {
              const lm = lessonMastery(l.n);
              return (
                <li key={l.n}>
                  <a href={`#/lesson/${l.n}`} className={`zl-chapnode ${classActive && set.classLesson === l.n ? 'is-class' : ''}`}>
                    <Ring value={lm.m + lm.s * 0.5} color={lm.m > 0.6 ? 'var(--indigo-700)' : 'var(--indigo-500)'}><span className="zl-chapnode__n zl-num">{l.n}</span></Ring>
                    <span className="zl-stack" style={{ minWidth: 0 }}>
                      <span className="zl-zh zl-chapnode__zh">{z(l.zh)}</span>
                      <span className="body-s zl-faint zl-num">{pct(lm.m)} tinta · {pct(lm.s)} pensil</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="zl-today__cols">
        <div className="zl-panel">
          <div className="zl-panel__head"><span className="zl-panel__title">Lanjutkan bacaan</span><a href="#/read" className="zl-link body-s" style={{ marginLeft: 'auto' }}>Semua</a></div>
          <div className="zl-list">
            {(recent.length ? recent.map(r => c.texts.find(t => t.id === r.textId)).filter(Boolean) : c.texts.filter(t => t.lesson <= Math.max(1, set.currentLesson)).slice(0, 3)).map(t => (
              <a key={t!.id} href={`#/read/${t!.id}`} className="zl-row">
                <span className="zl-stack zl-grow"><Hz t={t!.title} s={t!.titleS} className="title-s" /><span className="body-s zl-faint">Bab {t!.lesson} · {t!.chars} 字 · terbaca ±{pct(readability(null, t!))}</span></span>
                <ArrowRight size={14} className="zl-faint" />
              </a>
            ))}
            {!c.texts.length && <p className="zl-row body-s zl-faint">Bacaan belum tersedia.</p>}
          </div>
        </div>
        <div className="zl-panel">
          <div className="zl-panel__head"><span className="zl-panel__title">Kata yang hampir lupa</span>{fading.length > 0 && <button className="zl-link body-s" style={{ marginLeft: 'auto' }} onClick={() => go(`/session?words=${fading.map(f => encodeURIComponent(f.id)).join(',')}`)}>Latih</button>}</div>
          <div className="zl-list">
            {fading.length ? fading.map(f => { const w = c.wordById.get(f.id)!; return (
              <a key={f.id} href={`#/dict/word/${encodeURIComponent(f.id)}`} className="zl-row">
                <Hz t={w.f[0]} s={w.fs[0]} className="zl-today__word" />
                <span className="zl-stack zl-grow"><Py {...wordPy(w)} className="body-s" /><span className="body-s zl-muted">{w.arti}</span></span>
                <span className="body-s zl-faint zl-num" title="Peluang masih ingat">{pct(f.p)}</span>
              </a>
            ); }) : <p className="zl-row body-s zl-faint">{prog.words.size ? 'Belum ada kata yang mulai terlupa. Bagus!' : 'Muncul setelah kamu mulai berlatih.'}</p>}
          </div>
        </div>
        <div className="zl-panel">
          <div className="zl-panel__head"><span className="zl-panel__title">Pola minggu ini</span></div>
          {weekPattern ? (
            <a href={`#/dict/grammar/${weekPattern.id}`} className="zl-pattern-mini">
              <span className="zl-badge zl-badge--book">Bab {weekPattern.lesson}</span>
              <span className="title-s">{weekPattern.title}</span>
              <span className="zl-zh zl-pattern-mini__formula">{weekPattern.pattern[0]}</span>
              <span className="body-s zl-muted">{weekPattern.contoh[0]?.zh && <Hz t={weekPattern.contoh[0].zh} />} — {weekPattern.contoh[0]?.id}</span>
              <span className="zl-link body-s">Buka kartu pola dan drill</span>
            </a>
          ) : <p className="zl-row body-s zl-faint">—</p>}
        </div>
      </section>
    </div>
  );
}

function ClassToday({ active }: { active: boolean }) {
  const set = useSettings();
  const c = content();
  const [open, setOpen] = useState(false);
  if (active && !open) return (
    <p className="zl-notice zl-notice--class body-s"><ChalkboardTeacher size={16} />Hari ini di kelas: <b>Bab {set.classLesson}</b>. Sesi minggu ini memberi bobot lebih ke bab ini. <button className="zl-link" onClick={() => setOpen(true)}>Ubah</button></p>
  );
  if (!open) return <button className="zl-link body-s" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Hari ini di kelas: pilih bab yang baru diajarkan dosen</button>;
  return (
    <div className="zl-row-flex zl-gap-2 zl-wrap">
      <span className="body-s zl-muted">Bab di kelas:</span>
      {c.book.lessons.map(l => <button key={l.n} className={`zl-chip ${set.classLesson === l.n ? 'is-active' : ''}`} onClick={() => { setSettings({ classLesson: l.n, classUntil: Date.now() + 7 * 86400e3, currentLesson: Math.max(set.currentLesson, l.n) }); setOpen(false); }}>{l.n}</button>)}
      {active && <button className="zl-btn zl-btn--ghost zl-btn--sm" onClick={() => { setSettings({ classLesson: undefined, classUntil: undefined }); setOpen(false); }}>Hapus</button>}
    </div>
  );
}
