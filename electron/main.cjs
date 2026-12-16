// Exile Companion: Electron main process.
//
// Game hookups, all of them read-only and ToS-safe:
//   * Client.txt log: we only READ the text log the game writes to disk (zone changes, level ups, deaths).
//   * Clipboard: when YOU press Ctrl+C on an item in game, the game puts the item text on the clipboard.
//     We read it. We never send keys or clicks to the game, never read game memory, never touch network traffic.

const { app, BrowserWindow, globalShortcut, ipcMain, clipboard, dialog, shell, screen, Tray, Menu, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

const isDev = !!process.env.VITE_DEV_SERVER_URL;
let win = null;
let tray = null;

// ---------------------------------------------------------------- settings
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const defaults = {
  toggleHotkey: 'Ctrl+Shift+Space',
  clickThroughHotkey: 'Ctrl+Shift+X',
  checkItemHotkey: 'Ctrl+Shift+D',
  opacity: 0.96,
  logPath: '',
  watchClipboard: true,
  showOnItemCopy: true,
  bounds: null,
  alwaysOnTop: true,
};
let settings = { ...defaults };
function loadSettings() {
  try { settings = { ...defaults, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch { settings = { ...defaults }; }
}
function saveSettings() {
  try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch {}
}

// ---------------------------------------------------------------- window
function send(channel, payload) { if (win && !win.isDestroyed()) win.webContents.send(channel, payload); }

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  const b = settings.bounds || { width: 1180, height: 800, x: workArea.x + workArea.width - 1200, y: workArea.y + 40 };
  win = new BrowserWindow({
    ...b,
    minWidth: 760,
    minHeight: 480,
    frame: false,
    backgroundColor: '#0b0907',
    icon: path.join(__dirname, 'icon.png'),
    show: false,
    skipTaskbar: false,
    title: 'Exile Companion',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false },
  });
  // 'screen-saver' level keeps us above the game when it runs in Windowed Fullscreen.
  win.setAlwaysOnTop(settings.alwaysOnTop, 'screen-saver');
  win.setOpacity(settings.opacity);
  win.once('ready-to-show', () => win.show());
  const persist = () => { if (!win.isMinimized()) { settings.bounds = win.getBounds(); saveSettings(); } };
  win.on('moved', persist);
  win.on('resized', persist);

  if (isDev) win.loadURL(process.env.VITE_DEV_SERVER_URL);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

let clickThrough = false;
function toggleWindow() {
  if (!win) return;
  if (win.isVisible() && win.isFocused()) win.hide();
  else { win.show(); win.focus(); }
}
function setClickThrough(on) {
  clickThrough = on;
  win.setIgnoreMouseEvents(on, { forward: true });
  send('overlay:clickThrough', on);
}

function registerHotkeys() {
  globalShortcut.unregisterAll();
  const ok = [];
  try { ok.push(globalShortcut.register(settings.toggleHotkey, toggleWindow)); } catch { ok.push(false); }
  try { ok.push(globalShortcut.register(settings.clickThroughHotkey, () => setClickThrough(!clickThrough))); } catch { ok.push(false); }
  try { ok.push(globalShortcut.register(settings.checkItemHotkey, () => { if (!readClipboardOnce() && win) send('item:none', null); })); } catch { ok.push(false); }
  return ok;
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('Exile Companion');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show / hide', click: toggleWindow },
    { label: 'Click-through', type: 'checkbox', click: (m) => setClickThrough(m.checked) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
  tray.on('click', toggleWindow);
}

// ---------------------------------------------------------------- Client.txt
function candidateLogPaths() {
  const rel = ['Grinding Gear Games\\Path of Exile 2\\logs\\Client.txt', 'Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt'];
  const roots = [];
  for (const d of 'CDEFGHIJ') {
    roots.push(`${d}:\\Program Files (x86)\\`, `${d}:\\Program Files\\`, `${d}:\\`);
  }
  const out = [];
  for (const r of roots) for (const p of rel) out.push(r + p);
  for (const d of 'CDEFGHIJ') {
    out.push(`${d}:\\SteamLibrary\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt`);
    out.push(`${d}:\\Games\\Path of Exile 2\\logs\\Client.txt`);
    out.push(`${d}:\\Games\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt`);
    out.push(`${d}:\\Epic Games\\PathOfExile2\\logs\\Client.txt`);
  }
  if (process.platform !== 'win32') {
    const home = app.getPath('home');
    out.push(path.join(home, '.steam/steam/steamapps/common/Path of Exile 2/logs/Client.txt'));
    out.push(path.join(home, '.local/share/Steam/steamapps/common/Path of Exile 2/logs/Client.txt'));
  }
  return out;
}
function findLog() {
  if (settings.logPath && fs.existsSync(settings.logPath)) return settings.logPath;
  let best = null, bestTime = 0;
  for (const p of candidateLogPaths()) {
    try { const st = fs.statSync(p); if (st.mtimeMs > bestTime) { best = p; bestTime = st.mtimeMs; } } catch {}
  }
  return best;
}

// Line formats (PoE2 1.0). PoE2 does NOT log "You have entered X" for zones; the zone comes from the
// "Generating level" line (area id + area level) followed by "[SCENE] Set Source [Display Name]".
//   2026/12/05 14:03:19 617490312 2caa22f9 [DEBUG Client 28124] Generating level 22 area "G2_4_2" with seed 1466676539
//   2026/12/05 14:03:19 617490484 7fbd1225 [INFO Client 28124] [SCENE] Set Source [The Lost City]
//   ... [INFO Client 28124] : Exile (Tactician) is now level 22
//   ... [INFO Client 33776] : Exile has been slain.
//   ... : SomeName has joined the area.
//   ... : You have received 2 Passive Skill Points.
// System lines are anchored on "] : " right after the prefix so chat text can't fake them.
const PREFIX = /^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d \d+ \S+ \[\w+ Client \d+\] (.*)$/;
const RX = {
  build: /^\[ENGINE\] Build Revision: (\d+)/,
  generating: /^Generating level (\d+) area "([^"]+)"/,
  scene: /^\[SCENE\] Set Source \[(.+)\]$/,
  level: /^: (.+?) \(([^)]+)\) is now level (\d+)$/,
  slain: /^: (.+?) has (?:been slain|committed suicide)\.?$/,
  joined: /^: (.+?) has joined the area\.?$/,
  left: /^: (.+?) has left the area\.?$/,
  passive: /^Successfully (un|de)?allocated passive skill id: ([^,]+), name: (.+)$/,
  points: /^: You have received (\d+|an?) (.*?) Skill Points?\.?$/,
  whisperFrom: /^@From (?:<[^>]*> )?(.+?): (.*)$/,
  party: /^%(?:<[^>]*> )?(.+?): (.*)$/,
};
function parseLine(line) {
  const p = PREFIX.exec(line);
  if (!p) return null;
  const msg = p[1];
  let m;
  if ((m = RX.build.exec(msg))) return { type: 'build', rev: +m[1] };
  if ((m = RX.generating.exec(msg))) return { type: 'area', areaLevel: +m[1], areaId: m[2].replace(/^C_/, '') };
  if ((m = RX.scene.exec(msg))) {
    if (/^\((null|unknown)\)$|^Atlas$|^Act \d+$/.test(m[1])) return null; // panels, world map, logout
    return { type: 'entered', zone: m[1] };
  }
  if ((m = RX.level.exec(msg))) return { type: 'level', name: m[1], ascendancy: m[2], level: +m[3] };
  if ((m = RX.slain.exec(msg))) return { type: 'slain', name: m[1] };
  if ((m = RX.joined.exec(msg))) return { type: 'joined', name: m[1] };
  if ((m = RX.left.exec(msg))) return { type: 'left', name: m[1] };
  if ((m = RX.passive.exec(msg))) return { type: 'passive', on: !m[1], id: m[2], name: m[3].trim() };
  if ((m = RX.points.exec(msg))) return { type: 'points', amount: /^an?$/.test(m[1]) ? 1 : +m[1], kind: m[2] };
  if ((m = RX.whisperFrom.exec(msg))) return { type: 'whisper', from: m[1], text: m[2] };
  if ((m = RX.party.exec(msg))) return { type: 'party', from: m[1], text: m[2] };
  return null;
}

let logState = { path: null, pos: 0, timer: null, partial: '' };
function readTail(file, maxBytes) {
  // Read the last maxBytes of the file to rebuild state (current zone, current level) on startup.
  const st = fs.statSync(file);
  const start = Math.max(0, st.size - maxBytes);
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(st.size - start);
  fs.readSync(fd, buf, 0, buf.length, start);
  fs.closeSync(fd);
  return { text: buf.toString('utf8'), size: st.size };
}
/** Passive allocation events from the first `end` bytes of the log, read in 8 MB chunks (only lines mentioning passives are parsed). */
function olderPassives(file, end) {
  const out = [];
  if (!end) return out;
  const fd = fs.openSync(file, 'r');
  const CHUNK = 8 * 1024 * 1024;
  let rest = '';
  try {
    for (let pos = 0; pos < end; pos += CHUNK) {
      const buf = Buffer.alloc(Math.min(CHUNK, end - pos));
      fs.readSync(fd, buf, 0, buf.length, pos);
      const lines = (rest + buf.toString('utf8')).split(/\r?\n/);
      rest = lines.pop();
      for (const line of lines) if (line.includes('passive skill')) { const e = parseLine(line); if (e && e.type === 'passive') out.push(e); }
    }
  } finally { fs.closeSync(fd); }
  return out;
}
function startLogWatch() {
  stopLogWatch();
  const file = findLog();
  logState.path = file;
  console.log('[companion] Client.txt:', file || 'not found');
  if (!file) { send('log:status', { ok: false, path: null }); return; }
  try {
    const { text, size } = readTail(file, 2_000_000);
    logState.pos = size;
    // Passive points can date back weeks: scan the older part of a big log for those lines only.
    const history = olderPassives(file, Math.max(0, size - 2_000_000));
    for (const line of text.split(/\r?\n/)) { const e = parseLine(line); if (e) history.push(e); }
    send('log:status', { ok: true, path: file });
    send('log:history', history.filter((e, i) => e.type === 'passive' || e.type === 'build' || i >= history.length - 400));
  } catch (err) { send('log:status', { ok: false, path: file, error: String(err) }); return; }

  logState.timer = setInterval(() => {
    try {
      const st = fs.statSync(file);
      if (st.size < logState.pos) logState.pos = 0; // log was rotated or cleared
      if (st.size === logState.pos) return;
      const fd = fs.openSync(file, 'r');
      const buf = Buffer.alloc(st.size - logState.pos);
      fs.readSync(fd, buf, 0, buf.length, logState.pos);
      fs.closeSync(fd);
      logState.pos = st.size;
      const chunk = logState.partial + buf.toString('utf8');
      const lines = chunk.split(/\r?\n/);
      logState.partial = lines.pop();
      for (const line of lines) { const e = parseLine(line); if (e) send('log:event', e); }
    } catch {}
  }, 400);
}
function stopLogWatch() { if (logState.timer) clearInterval(logState.timer); logState = { path: null, pos: 0, timer: null, partial: '' }; }

// ---------------------------------------------------------------- clipboard (items you Ctrl+C yourself)
// GGG's tool policy: reading the clipboard "may only be performed once per manual key press".
// So we never poll. We passively listen for YOUR Ctrl+C (or Ctrl+Alt+C) key press and read the clipboard
// once, shortly after, when the game has put the item text there. Nothing is ever sent to the game.
let lastClip = '';
function readClipboardOnce() {
  const t = clipboard.readText();
  if (!/^Item Class: /m.test(t) || !t.includes('--------')) return false;
  if (t === lastClip) return true;
  lastClip = t;
  send('item:copied', t);
  if (settings.showOnItemCopy && win && !win.isVisible()) win.showInactive();
  return true;
}
let hook = null;
function startClipboardWatch() {
  try {
    const { uIOhook, UiohookKey } = require('uiohook-napi');
    hook = uIOhook;
    uIOhook.on('keydown', (e) => {
      if (!settings.watchClipboard || !e.ctrlKey || e.keycode !== UiohookKey.C) return;
      setTimeout(readClipboardOnce, 120);
    });
    uIOhook.start();
    send('clip:mode', 'ctrl-c');
    console.log('[companion] Ctrl+C item reading active');
  } catch (err) {
    // Fallback: a companion hotkey that reads the clipboard once (press it right after Ctrl+C).
    send('clip:mode', 'hotkey');
    console.log('[companion] key listener unavailable, use the check-item hotkey:', String(err));
  }
}

// ---------------------------------------------------------------- IPC
ipcMain.handle('settings:get', () => settings);
ipcMain.handle('settings:set', (_e, patch) => {
  settings = { ...settings, ...patch };
  saveSettings();
  if ('opacity' in patch) win.setOpacity(settings.opacity);
  if ('alwaysOnTop' in patch) win.setAlwaysOnTop(settings.alwaysOnTop, 'screen-saver');
  if ('logPath' in patch) startLogWatch();
  let hotkeysOk = null;
  if ('toggleHotkey' in patch || 'clickThroughHotkey' in patch || 'checkItemHotkey' in patch) hotkeysOk = registerHotkeys();
  return { settings, hotkeysOk };
});
ipcMain.handle('log:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Find Path of Exile 2 Client.txt', filters: [{ name: 'Client.txt', extensions: ['txt'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  settings.logPath = r.filePaths[0]; saveSettings(); startLogWatch();
  return settings.logPath;
});
ipcMain.handle('log:restart', () => { startLogWatch(); return logState.path; });
ipcMain.on('window:hide', () => win.hide());
ipcMain.on('window:minimize', () => win.minimize());
ipcMain.on('window:clickThrough', (_e, on) => setClickThrough(!!on));
ipcMain.on('open:external', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });

// ---------------------------------------------------------------- lifecycle
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });
app.whenReady().then(() => {
  loadSettings();
  createWindow();
  try { createTray(); } catch {}
  registerHotkeys();
  win.webContents.on('did-finish-load', () => { startLogWatch(); startClipboardWatch(); });
});
app.on('will-quit', () => { globalShortcut.unregisterAll(); try { hook && hook.stop(); } catch {} });
app.on('window-all-closed', () => app.quit());
