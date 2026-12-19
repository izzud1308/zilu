import { useMemo, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { setSettings } from '../lib/settings';
import { markKnown, introduceWord } from '../lib/srs';
import { shuffle, distractors } from '../lib/exercises';
import { writingChars } from '../lib/session';
import { go } from '../lib/router';
import type { Word } from '../lib/types';
import { Hz, Seg, useZh } from '../components/ui';

type Q = { w: Word; options: string[] };

export function Onboarding() {
  const c = content();
  const z = useZh();
  const [stage, setStage] = useState<'welcome' | 'pick' | 'test' | 'done'>('welcome');
  const [upTo, setUpTo] = useState(3);
  const [script, setScript] = useState<'trad' | 'simp'>('trad');
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [summary, setSummary] = useState<{ strong: number[]; weak: number[] }>({ strong: [], weak: [] });

  const questions: Q[] = useMemo(() => {
    const out: Q[] = [];
    for (let L = 0; L <= upTo; L++) {
      const ws = shuffle(c.words.filter(w => w.lesson === L && w.cls !== 'frasa' && w.cls !== 'nama')).slice(0, 4);
      for (const w of ws) out.push({ w, options: shuffle([w.arti, ...distractors(w).map(d => d.arti)]) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upTo, stage === 'test']);

  const finish = async (ans: Record<string, boolean>) => {
    const strong: number[] = [], weak: number[] = [];
    for (let L = 0; L <= upTo; L++) {
      const qs = questions.filter(q => q.w.lesson === L);
      const ok = qs.filter(q => ans[q.w.id]).length;
      const lessonWords = c.words.filter(w => w.lesson === L);
      if (qs.length && ok / qs.length >= 0.75) {
        strong.push(L);
        await markKnown(lessonWords.filter(w => ans[w.id] !== false), 'sedang');
        for (const w of lessonWords.filter(w => ans[w.id] === false)) await introduceWord(w, { writing: writingChars(w) });
      } else {
        weak.push(L);
        for (const q of qs.filter(q => ans[q.w.id])) await markKnown([q.w], 'sedang');
      }
    }
    setSummary({ strong, weak });
    setSettings({ currentLesson: upTo });
    setStage('done');
  };

  if (stage === 'welcome') return (
    <div className="zl-page zl-page--narrow zl-onboard">
      <span className="zl-seal zl-seal--lg">字</span>
      <h1 className="display-xl">歡迎來到字路</h1>
      <p className="body-l">字路 (Zìlù, “jalan hanzi”) adalah pelatih membaca dan mengingat untuk <b>時代華語 1</b> Bab 0–8. Setiap hari ia memilihkan apa yang perlu kamu ulang, baca, dan latih.</p>
      <ul className="zl-onboard__list body">
        <li><b>Bacaan adalah panggungnya.</b> Semua teks orisinal, hanya memakai kata yang sudah kamu pelajari.</li>
        <li><b>Tinta dan pensil.</b> Kata yang masih dipelajari bergaris putus-putus; yang sudah dikuasai tanpa tanda.</li>
        <li><b>Progres tersimpan di perangkat ini</b> dan bisa diekspor kapan saja. Tidak ada akun, tidak ada biaya.</li>
      </ul>
      <div className="zl-field"><span className="zl-field__label">Aksara</span><Seg label="Aksara" value={script} onChange={(v) => { setScript(v); setSettings({ script: v }); }} options={[{ value: 'trad', label: '繁體 Tradisional (buku)' }, { value: 'simp', label: '简体 Sederhana' }]} /></div>
      <button className="zl-btn zl-btn--primary zl-btn--xl" onClick={() => setStage('pick')}>Mulai<ArrowRight size={18} /></button>
    </div>
  );

  if (stage === 'pick') return (
    <div className="zl-page zl-page--narrow zl-onboard">
      <p className="zl-eyebrow">Langkah 1 dari 2</p>
      <h1 className="display-l">Sampai bab berapa yang sudah kamu pelajari?</h1>
      <p className="body-l zl-muted">字路 tidak akan menyuruhmu mengulang dari nol. Tes singkat (±5 menit, 4 kata per bab) menandai kata yang sudah kuat.</p>
      <div className="zl-onboard__lessons">
        {c.book.lessons.map(l => (
          <button key={l.n} className={`zl-onboard__lesson ${l.n <= upTo ? 'is-active' : ''}`} onClick={() => setUpTo(l.n)}>
            <span className="title-s">Bab {l.n}</span><span className="zl-zh body-s">{z(l.zh)}</span>
          </button>
        ))}
      </div>
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <button className="zl-btn zl-btn--primary zl-btn--lg" onClick={() => { setI(0); setAnswers({}); setStage('test'); }}>Tes penempatan ({(upTo + 1) * 4} soal)<ArrowRight size={16} /></button>
        <button className="zl-btn zl-btn--ghost zl-btn--lg" onClick={() => { setSettings({ onboarded: true, currentLesson: 0 }); go('/lesson/0'); }}>Saya baru mulai, lewati tes</button>
      </div>
    </div>
  );

  if (stage === 'test') {
    const q = questions[i];
    if (!q) return <div className="zl-page zl-page--narrow"><p className="zl-muted">Menghitung…</p></div>;
    const pick = (o: string | null) => {
      const a = { ...answers, [q.w.id]: o === q.w.arti };
      setAnswers(a);
      setI(i + 1);
      if (i + 1 >= questions.length) finish(a);
    };
    return (
      <div className="zl-page zl-page--narrow">
        <p className="zl-eyebrow zl-num">Tes penempatan · {i + 1} / {questions.length} · Bab {q.w.lesson}</p>
        <div className="zl-progress" style={{ margin: '8px 0 24px' }}><span style={{ width: `${(i / questions.length) * 100}%` }} /></div>
        <div className="zl-ex">
          <div className="zl-ex__prompt"><Hz t={q.w.f[0]} s={q.w.fs[0]} className="zl-ex__hanzi" /></div>
          <p className="zl-ex__q">Apa artinya?</p>
          <div className="zl-choices">{q.options.map((o, k) => <button key={o + k} className="zl-choice" onClick={() => pick(o)}><span className="zl-kbd">{k + 1}</span><span className="zl-choice__label">{o}</span></button>)}</div>
          <button className="zl-btn zl-btn--ghost" onClick={() => pick(null)}>Tidak tahu</button>
        </div>
      </div>
    );
  }

  return (
    <div className="zl-page zl-page--narrow zl-onboard">
      <p className="zl-eyebrow">Langkah 2 dari 2</p>
      <h1 className="display-l">Siap.</h1>
      <p className="body-l">{summary.strong.length ? <>Bab {summary.strong.join(', ')} ditandai sudah dikenal (pensil) — kata-katanya akan diulang sesuai jadwal sampai menjadi tinta.</> : 'Belum ada bab yang ditandai kuat.'} {summary.weak.length > 0 && <>Bab {summary.weak.join(', ')} akan dipelajari lewat Belajar per Bab.</>}</p>
      <div className="zl-row-flex zl-gap-2 zl-wrap">
        <button className="zl-btn zl-btn--primary zl-btn--xl" onClick={() => { setSettings({ onboarded: true }); go('/session?len=10'); }}>Sesi pertama (10 menit)<ArrowRight size={18} /></button>
        <button className="zl-btn zl-btn--secondary zl-btn--xl" onClick={() => { setSettings({ onboarded: true }); go('/'); }}>Ke Hari ini</button>
      </div>
    </div>
  );
}
