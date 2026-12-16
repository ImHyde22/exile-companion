import { useEffect, useRef } from 'react';
import { bridge } from './lib/bridge';
import { useLevel, useStore, type Tab } from './lib/store';
import { activeBuild, classes } from './data';
import { Home } from './views/Home';
import { BuildView } from './views/Build';
import { Skills } from './views/Skills';
import { Gear } from './views/Gear';
import { Campaign } from './views/Campaign';
import { Items } from './views/Items';
import { Party } from './views/Party';
import { SettingsView } from './views/Settings';
import { Setup } from './components/Setup';

/** Every tab has its own colour and icon, shown in the menu and as a banner at the top of the page. */
const NAV: { id: Tab; label: string; ico: string; color: string; about: string }[] = [
  { id: 'home', label: 'Right Now', ico: '🧭', color: '#e6b84c', about: 'Where you are, what to use at your level, what to do next' },
  { id: 'build', label: 'Build Guide', ico: '📜', color: '#e0664f', about: 'Pick a build: how it works, gems per level, tree, ascendancy' },
  { id: 'skills', label: 'Skill Gems', ico: '💎', color: '#3fc2b8', about: 'Every gem, laid out like the in-game gem window' },
  { id: 'gear', label: 'Gear & Uniques', ico: '🛡️', color: '#d68a3c', about: 'Stats to look for on each slot, and uniques for your build' },
  { id: 'campaign', label: 'Campaign', ico: '🗺️', color: '#7cc06c', about: 'Permanent bonuses and every zone, act by act' },
  { id: 'items', label: 'Item Check', ico: '🔍', color: '#8a96ff', about: 'Ctrl+C an item in game to see if it suits your build' },
  { id: 'party', label: 'Party', ico: '👥', color: '#d27ac0', about: 'Playing in a group: who is here and general tips' },
];
const SETTINGS = { id: 'settings' as Tab, label: 'Settings', ico: '⚙️', color: '#a09a90', about: 'Log file, hotkeys, overlay options' };

export function App() {
  const { s, d } = useStore();
  const level = useLevel();
  const build = activeBuild(s.classId, s.buildId[s.classId]);
  const me = s.characters[s.me];
  const tab = NAV.find((n) => n.id === s.tab) ?? SETTINGS;

  // Level-up toast: tell you what changes in your gem setup at the new level.
  const lastLevel = useRef<number | null>(null);
  useEffect(() => {
    const prev = lastLevel.current;
    lastLevel.current = level;
    if (prev == null || level <= prev || !build) return;
    const steps = build.leveling.filter((st) => st.level > prev && st.level <= level);
    if (steps.length) d({ type: 'toast', title: `Level ${level}: ${steps.map((x) => x.title).join(' · ')}`, lines: [] });
  }, [level]);

  // Follow the class the log reports (Shadow/Monk ascendancies included) for the "me" character.
  useEffect(() => {
    if (!me) return;
    const cls = classes.find((c) => c.name === me.ascendancy || c.ascendancies.some((a) => a.name === me.ascendancy));
    if (cls && cls.id !== s.classId) d({ type: 'set', patch: { classId: cls.id } });
  }, [me?.ascendancy]);

  useEffect(() => {
    if (!s.toast) return;
    const t = setTimeout(() => d({ type: 'dismissToast' }), 25000);
    return () => clearTimeout(t);
  }, [s.toast?.t]);

  const toastSteps = s.toast && build ? build.leveling.filter((st) => s.toast!.title.includes(st.title)) : [];

  return (
    <div className="app">
      <div className="titlebar">
        <div className="brand">Exile Companion<small>PoE2</small></div>
        <div className="status">
          <span><span className={`dot ${s.log.ok ? 'on' : ''}`} /> {s.log.ok ? 'Reading game log' : bridge.isElectron ? 'Game log not found' : 'Browser preview'}</span>
          {s.zone && <span>· <b>{s.zone}</b>{s.areaLevel ? ` (area ${s.areaLevel})` : ''}</span>}
          {me && <span>· <b>{me.name}</b> lv {me.level}</span>}
        </div>
        <div className="spacer" />
        <button className="winbtn" title="Settings" onClick={() => d({ type: 'set', patch: { tab: 'settings' } })}>⚙</button>
        <button className="winbtn" title="Minimize" onClick={() => bridge.minimize()}>–</button>
        <button className="winbtn" title="Hide (hotkey brings it back)" onClick={() => bridge.hide()}>✕</button>
      </div>
      <div className="body">
        <nav className="nav">
          <div className="classpick">
            {classes.map((c) => (
              <button key={c.id} className={s.classId === c.id ? 'active' : ''} onClick={() => d({ type: 'set', patch: { classId: c.id } })}>
                {c.name}
              </button>
            ))}
          </div>
          <div className="lvl">
            Level
            {me ? <b style={{ color: 'var(--text)' }}>{me.level}</b> : (
              <input type="number" min={1} max={100} value={s.manualLevel} onChange={(e) => d({ type: 'set', patch: { manualLevel: Math.max(1, Math.min(100, +e.target.value || 1)) } })} />
            )}
            {me && <span className="faint">(from log)</span>}
          </div>
          <div className="sep" />
          {NAV.map((n) => (
            <button key={n.id} className={s.tab === n.id ? 'active' : ''} style={{ ['--tab' as any]: n.color }} onClick={() => d({ type: 'set', patch: { tab: n.id } })}>
              <span className="ico">{n.ico}</span>{n.label}
              {n.id === 'items' && s.items.length > 0 && <span className="chip" style={{ marginLeft: 'auto' }}>{s.items.length}</span>}
            </button>
          ))}
          <div className="sep" />
          <button className={s.tab === 'settings' ? 'active' : ''} style={{ ['--tab' as any]: SETTINGS.color }} onClick={() => d({ type: 'set', patch: { tab: 'settings' } })}>
            <span className="ico">{SETTINGS.ico}</span>Settings
          </button>
          <div style={{ flex: 1 }} />
          <div className="faint small sans" style={{ padding: '6px' }}>
            <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> show/hide<br />
            <kbd>Ctrl</kbd>+<kbd>C</kbd> an item in game to check it
          </div>
        </nav>
        <main className="main" style={{ ['--tab' as any]: tab.color }}>
          <div className="tab-banner">
            <span className="tb-ico">{tab.ico}</span>
            <span className="tb-name">{tab.label}</span>
            <span className="tb-about">{tab.about}</span>
          </div>
          {s.tab === 'home' && <Home />}
          {s.tab === 'build' && <BuildView />}
          {s.tab === 'skills' && <Skills />}
          {s.tab === 'gear' && <Gear />}
          {s.tab === 'campaign' && <Campaign />}
          {s.tab === 'items' && <Items />}
          {s.tab === 'party' && <Party />}
          {s.tab === 'settings' && <SettingsView />}
        </main>
      </div>
      {s.clickThrough && <div className="clickthrough-banner">Click-through on: clicks go to the game. Press the click-through hotkey again to interact.</div>}
      {s.toast && (
        <div className="toast panel framed" onClick={() => d({ type: 'dismissToast' })}>
          <div className="row between"><h3>{s.toast.title}</h3><span className="faint small sans">click to close</span></div>
          <div className="grid" style={{ marginTop: 8 }}>
            {toastSteps.flatMap((st) => st.setups).map((su, i) => <Setup key={i} setup={su} />)}
            {toastSteps.flatMap((st) => st.notes ?? []).map((n, i) => <div key={i} className="small dim sans">• {n}</div>)}
          </div>
        </div>
      )}
    </div>
  );
}
