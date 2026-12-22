import { useEffect, useState, type ReactNode } from 'react';
import { BookOpenText, Books, ChartLineUp, House, MagnifyingGlass, Barbell } from '@phosphor-icons/react';
import { useContent } from './lib/content';
import { useRoute, type Route } from './lib/router';
import { useSettings, setSettings } from './lib/settings';
import { useProgress, dueRows } from './lib/srs';
import { Palette } from './components/Palette';
import { Seg, Toasts, Wordmark } from './components/ui';
import { Today } from './screens/Today';
import { Session } from './screens/Session';
import { Library, Reader } from './screens/Reader';
import { Dictionary, WordCard, GrammarCard } from './screens/Dictionary';
import { DictGroup } from './screens/DictGroups';
import { Practice } from './screens/Practice';
import { Hafal } from './screens/Hafal';
import { LessonPath } from './screens/Lesson';
import { Me } from './screens/Me';
import { Settings } from './screens/Settings';
import { Onboarding } from './screens/Onboarding';

const NAV = [
  { path: '/', match: (r: Route) => r.path === '/' || r.parts[0] === 'session' || r.parts[0] === 'lesson', label: 'Hari ini', icon: House },
  { path: '/read', match: (r: Route) => r.parts[0] === 'read', label: 'Baca', icon: BookOpenText },
  { path: '/practice', match: (r: Route) => r.parts[0] === 'practice' || r.parts[0] === 'hafal', label: 'Latihan', icon: Barbell },
  { path: '/dict', match: (r: Route) => r.parts[0] === 'dict', label: 'Kamus', icon: Books },
  { path: '/me', match: (r: Route) => r.parts[0] === 'me' || r.parts[0] === 'settings', label: 'Saya', icon: ChartLineUp },
];

function screen(r: Route): ReactNode {
  const [a, b, c] = r.parts;
  switch (a) {
    case undefined: return <Today />;
    case 'session': return <Session key={r.query.toString()} query={r.query} />;
    case 'read': return b ? <Reader key={b} id={b} /> : <Library />;
    case 'dict':
      if (b === 'group' && c) return <DictGroup key={c} id={c} />;
      if (b === 'word' && c) return <WordCard key={c} id={c} />;
      if (b === 'grammar' && c) return <GrammarCard key={c} id={c} />;
      return <Dictionary tab={b === 'grammar' ? 'grammar' : b === 'hanzi' ? 'hanzi' : 'words'} />;
    case 'practice': return <Practice mode={b} sub={c} query={r.query} />;
    case 'hafal': return <Hafal key={r.path} deck={b} mode={c} query={r.query} />;
    case 'lesson': return <LessonPath key={b} n={Number(b ?? 0)} step={c} />;
    case 'me': return <Me />;
    case 'settings': return <Settings />;
    case 'start': return <Onboarding />;
    default: return <Today />;
  }
}

export function App() {
  const st = useContent();
  const route = useRoute();
  const settings = useSettings();
  const prog = useProgress();
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (st.status === 'loading' || !prog.ready) return <div className="zl-boot"><span className="zl-seal zl-seal--lg">字</span><p className="zl-muted">Memuat materi…</p></div>;
  if (st.status === 'error') return <div className="zl-boot"><span className="zl-seal zl-seal--lg">字</span><p>Materi gagal dimuat.</p><p className="zl-faint body-s">{st.error}</p><button className="zl-btn zl-btn--secondary" onClick={() => location.reload()}>Muat ulang</button></div>;

  const due = dueRows().length;
  const focus = route.parts[0] === 'session' || (route.parts[0] === 'hafal' && !!route.parts[2]) || (route.parts[0] === 'practice' && !!route.parts[1] && route.parts[1] !== 'exam-report');
  const needsOnboarding = !settings.onboarded && route.parts[0] !== 'start' && route.parts[0] !== 'settings';

  return (
    <div className={`zl-app ${focus ? 'is-focus' : ''}`}>
      <a href="#main" className="zl-sr zl-skip">Lewati ke konten</a>
      <header className="zl-topbar">
        <Wordmark />
        <nav className="zl-nav" aria-label="Navigasi utama">
          {NAV.map(n => (
            <a key={n.path} href={'#' + n.path} className={`zl-nav__item ${n.match(route) ? 'is-active' : ''}`} aria-current={n.match(route) ? 'page' : undefined}>
              <n.icon size={18} />{n.label}{n.path === '/' && due > 0 && <span className="zl-nav__count zl-num" aria-label={`${due} ulangan jatuh tempo`}>{due > 99 ? '99+' : due}</span>}
            </a>
          ))}
        </nav>
        <div className="zl-topbar__right">
          <button className="zl-quicksearch" onClick={() => setPalette(true)} aria-label="Kamus cepat">
            <MagnifyingGlass size={16} /><span className="zl-quicksearch__label">Kamus cepat</span><span className="zl-kbd">/</span>
          </button>
          <Seg label="Aksara" value={settings.script} onChange={(v) => setSettings({ script: v })} options={[{ value: 'trad', label: '繁' }, { value: 'simp', label: '简' }]} />
        </div>
      </header>
      <main id="main" className="zl-main" key={route.path}>
        {needsOnboarding ? <Onboarding /> : screen(route)}
      </main>
      <nav className="zl-tabbar" aria-label="Navigasi utama">
        {NAV.map(n => (
          <a key={n.path} href={'#' + n.path} className={`zl-tabbar__item ${n.match(route) ? 'is-active' : ''}`} aria-current={n.match(route) ? 'page' : undefined}>
            <n.icon size={22} />{n.label}
          </a>
        ))}
      </nav>
      {palette && <Palette onClose={() => setPalette(false)} />}
      <Toasts />
    </div>
  );
}
