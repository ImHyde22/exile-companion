const { contextBridge, ipcRenderer } = require('electron');

function on(channel, cb) {
  const h = (_e, payload) => cb(payload);
  ipcRenderer.on(channel, h);
  return () => ipcRenderer.removeListener(channel, h);
}

contextBridge.exposeInMainWorld('poe', {
  isElectron: true,
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  pickLog: () => ipcRenderer.invoke('log:pick'),
  restartLog: () => ipcRenderer.invoke('log:restart'),
  hide: () => ipcRenderer.send('window:hide'),
  minimize: () => ipcRenderer.send('window:minimize'),
  setClickThrough: (on) => ipcRenderer.send('window:clickThrough', on),
  openExternal: (url) => ipcRenderer.send('open:external', url),
  onLogStatus: (cb) => on('log:status', cb),
  onLogHistory: (cb) => on('log:history', cb),
  onLogEvent: (cb) => on('log:event', cb),
  onItemCopied: (cb) => on('item:copied', cb),
  onClickThrough: (cb) => on('overlay:clickThrough', cb),
});
