// Talks to the Electron main process. In a plain browser (vite preview) it falls back to a mock,
// so the UI can be developed and checked without the game.
import type { LogEvent } from './types';

export interface Settings {
  toggleHotkey: string;
  clickThroughHotkey: string;
  opacity: number;
  logPath: string;
  watchClipboard: boolean;
  showOnItemCopy: boolean;
  alwaysOnTop: boolean;
}

type Unsub = () => void;
export interface Bridge {
  isElectron: boolean;
  getSettings(): Promise<Settings>;
  setSettings(patch: Partial<Settings>): Promise<{ settings: Settings; hotkeysOk: boolean[] | null }>;
  pickLog(): Promise<string | null>;
  restartLog(): Promise<string | null>;
  hide(): void;
  minimize(): void;
  setClickThrough(on: boolean): void;
  openExternal(url: string): void;
  onLogStatus(cb: (s: { ok: boolean; path: string | null; error?: string }) => void): Unsub;
  onLogHistory(cb: (h: LogEvent[]) => void): Unsub;
  onLogEvent(cb: (e: LogEvent) => void): Unsub;
  onItemCopied(cb: (text: string) => void): Unsub;
  onClickThrough(cb: (on: boolean) => void): Unsub;
}

const mockSettings: Settings = {
  toggleHotkey: 'Ctrl+Shift+Space',
  clickThroughHotkey: 'Ctrl+Shift+X',
  opacity: 0.96,
  logPath: '',
  watchClipboard: true,
  showOnItemCopy: true,
  alwaysOnTop: true,
};

function mockBridge(): Bridge {
  const listeners: Record<string, Set<(x: any) => void>> = {};
  const on = (ch: string) => (cb: (x: any) => void) => {
    (listeners[ch] ??= new Set()).add(cb);
    return () => listeners[ch].delete(cb);
  };
  const emit = (ch: string, x: unknown) => listeners[ch]?.forEach((cb) => cb(x));
  // Expose a tiny debug hook so the browser preview can simulate game events.
  (window as any).__poeEmit = emit;
  return {
    isElectron: false,
    getSettings: async () => mockSettings,
    setSettings: async (p) => { Object.assign(mockSettings, p); return { settings: mockSettings, hotkeysOk: null }; },
    pickLog: async () => null,
    restartLog: async () => null,
    hide: () => {},
    minimize: () => {},
    setClickThrough: () => {},
    openExternal: (url) => window.open(url, '_blank'),
    onLogStatus: on('log:status'),
    onLogHistory: on('log:history'),
    onLogEvent: on('log:event'),
    onItemCopied: on('item:copied'),
    onClickThrough: on('overlay:clickThrough'),
  };
}

export const bridge: Bridge = (window as any).poe ?? mockBridge();
