import { useEffect, useState } from 'react';
import { bridge, type Settings } from '../lib/bridge';
import { useStore } from '../lib/store';
import { DataAge } from '../components/DataAge';
import { meta } from '../data';

export function SettingsView() {
  const { s, d } = useStore();
  const [st, setSt] = useState<Settings | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { bridge.getSettings().then(setSt); }, []);
  if (!st) return null;

  const save = async (patch: Partial<Settings>) => {
    const r = await bridge.setSettings(patch);
    setSt(r.settings);
    if (r.hotkeysOk && r.hotkeysOk.some((x) => !x)) setMsg('That hotkey could not be registered (taken by another app, or invalid). Try another.');
    else setMsg('Saved.');
  };

  return (
    <div>
      <h1>Settings</h1>
      {!bridge.isElectron && <p className="warn-t">You're viewing the browser preview. Game hookups and hotkeys work in the desktop app (<span className="mono">npm run dev</span>).</p>}

      <h2>Game log</h2>
      <div className="panel">
        <p className="small">
          <span className={`dot ${s.log.ok ? 'on' : ''}`} />{' '}
          {s.log.ok ? <>Reading <span className="mono">{s.log.path}</span></> : 'Client.txt not found automatically.'}
        </p>
        <p className="small dim">The game writes <span className="mono">logs\Client.txt</span> inside its install folder. The companion only reads it: zone changes, level ups, deaths, party joins.</p>
        <div className="row">
          <button className="btn sm" onClick={async () => { const p = await bridge.pickLog(); if (p) setMsg('Log file set.'); }}>Choose Client.txt…</button>
          <button className="btn sm ghost" onClick={() => bridge.restartLog()}>Search again</button>
        </div>
      </div>

      <h2>Overlay</h2>
      <div className="panel grid g2">
        <label className="small">Show / hide hotkey<br />
          <input className="field" defaultValue={st.toggleHotkey} onBlur={(e) => e.target.value !== st.toggleHotkey && save({ toggleHotkey: e.target.value })} />
        </label>
        <label className="small">Click-through hotkey (clicks pass to the game)<br />
          <input className="field" defaultValue={st.clickThroughHotkey} onBlur={(e) => e.target.value !== st.clickThroughHotkey && save({ clickThroughHotkey: e.target.value })} />
        </label>
        <label className="small">Opacity: {Math.round(st.opacity * 100)}%<br />
          <input type="range" min={0.4} max={1} step={0.02} value={st.opacity} onChange={(e) => save({ opacity: +e.target.value })} style={{ width: '100%' }} />
        </label>
        <div className="small">
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={st.alwaysOnTop} onChange={(e) => save({ alwaysOnTop: e.target.checked })} /> Stay on top of the game</label>
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={st.watchClipboard} onChange={(e) => save({ watchClipboard: e.target.checked })} /> Check items I Ctrl+C</label>
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={st.showOnItemCopy} onChange={(e) => save({ showOnItemCopy: e.target.checked })} /> Pop up when I copy an item</label>
        </div>
        <p className="small dim sans" style={{ gridColumn: '1 / -1' }}>Hotkeys use Electron's format, e.g. <span className="mono">Ctrl+Shift+Space</span>, <span className="mono">Alt+F1</span>, <span className="mono">F7</span>. For the overlay to sit on top, set the game to <b>Windowed Fullscreen</b> in Options → Graphics.</p>
      </div>
      {msg && <p className="good-t small">{msg}</p>}

      <h2>Is this safe? (bans)</h2>
      <div className="panel small">
        <ul className="bul">
          {meta.safety.map((x) => <li key={x}>{x}</li>)}
        </ul>
      </div>

      <h2>Data</h2>
      <div className="panel small">
        <p>Builds and game data: <span className="hl">{meta.patch}</span>, checked {meta.checked}.</p>
        <DataAge always />
        <ul className="bul">{meta.notes.map((x) => <li key={x}>{x}</li>)}</ul>
        <button className="btn sm ghost" onClick={() => { if (confirm('Clear ticked zones and bonuses?')) d({ type: 'set', patch: { checked: {} } }); }}>Reset campaign checklist</button>
      </div>
    </div>
  );
}
