import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { bridge } from './bridge';
import type { ClassId, LogEvent } from './types';
import { parseItem, type ParsedItem } from './item';
import areas from '../data/generated/areas.json';

const areaInfo = (id: string) => (areas as Record<string, { n: string; a: number; l: number; t: number }>)[id];

export type Tab = 'home' | 'build' | 'skills' | 'gear' | 'campaign' | 'items' | 'party' | 'settings';

export interface CharacterInfo { name: string; ascendancy: string; level: number }

export interface State {
  tab: Tab;
  classId: ClassId;
  buildId: Record<ClassId, string>;
  /** Level shown when the log has not told us yet. */
  manualLevel: number;
  /** Characters seen levelling in the log, by name. */
  characters: Record<string, CharacterInfo>;
  /** Which character in the log is "me". */
  me: string;
  zone: string;
  areaId: string;
  areaLevel: number;
  zoneSince: number;
  deaths: number;
  inArea: string[];
  feed: { t: number; text: string; kind: string }[];
  items: ParsedItem[];
  checked: Record<string, boolean>;
  log: { ok: boolean; path: string | null; error?: string };
  toast: { t: number; title: string; lines: string[] } | null;
  clickThrough: boolean;
  search: string;
  /** Passive nodes allocated, per character, read from the log ("Successfully allocated passive skill"). */
  passives: Record<string, string[]>;
  /** The game's build number, from the log line the client writes at startup. */
  gameBuild: number;
  /** Gems you've ticked as "I have this", per character. The game log doesn't record gems, so this is manual. */
  owned: Record<string, string[]>;
}

const persisted = ['classId', 'buildId', 'manualLevel', 'me', 'checked', 'tab', 'passives', 'owned', 'gameBuild'] as const;
const LS_KEY = 'exile-companion:v1';

function initial(): State {
  const base: State = {
    tab: 'home',
    classId: 'shadow',
    buildId: { shadow: '', monk: '' },
    manualLevel: 18,
    characters: {},
    me: '',
    zone: '',
    areaId: '',
    areaLevel: 0,
    zoneSince: Date.now(),
    deaths: 0,
    inArea: [],
    feed: [],
    items: [],
    checked: {},
    log: { ok: false, path: null },
    toast: null,
    clickThrough: false,
    search: '',
    passives: {},
    gameBuild: 0,
    owned: {},
  };
  try {
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    for (const k of persisted) if (k in saved) (base as any)[k] = saved[k];
  } catch {}
  return base;
}

export type Action =
  | { type: 'set'; patch: Partial<State> }
  | { type: 'log'; e: LogEvent; live: boolean }
  | { type: 'item'; text: string }
  | { type: 'check'; id: string; on: boolean }
  | { type: 'toast'; title: string; lines: string[] }
  | { type: 'dismissToast' }
  | { type: 'guessMe'; name: string }
  | { type: 'own'; gem: string; on: boolean };

/** Key for per-character data: your character's name from the log, or "default" until we know it. */
export const charKey = (s: State) => s.me || 'default';

function pushFeed(s: State, text: string, kind: string): State['feed'] {
  return [{ t: Date.now(), text, kind }, ...s.feed].slice(0, 60);
}

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'set':
      return { ...s, ...a.patch };
    case 'check':
      return { ...s, checked: { ...s.checked, [a.id]: a.on } };
    case 'toast':
      return { ...s, toast: { t: Date.now(), title: a.title, lines: a.lines } };
    case 'dismissToast':
      return { ...s, toast: null };
    case 'own': {
      const k = charKey(s);
      const cur = new Set(s.owned[k] ?? []);
      if (a.on) cur.add(a.gem); else cur.delete(a.gem);
      return { ...s, owned: { ...s.owned, [k]: [...cur] } };
    }
    case 'guessMe':
      return s.me ? s : { ...s, me: a.name };
    case 'item': {
      const item = parseItem(a.text);
      if (!item) return s;
      return { ...s, items: [item, ...s.items.filter((i) => i.raw !== item.raw)].slice(0, 20), tab: 'items' };
    }
    case 'log': {
      const e = a.e as any;
      switch (e.type) {
        case 'area': {
          // "Generating level N area ID" fires on every zone change: this is the real "entered a zone" signal.
          const info = areaInfo(e.areaId);
          const zone = info?.n ?? e.areaId;
          return {
            ...s,
            areaId: e.areaId,
            areaLevel: e.areaLevel,
            zone,
            zoneSince: Date.now(),
            inArea: [],
            checked: { ...s.checked, [`zone:${zone}`]: true },
            feed: a.live ? pushFeed(s, `Entered ${zone}${info?.t ? '' : ` (area level ${e.areaLevel})`}`, 'zone') : s.feed,
          };
        }
        case 'entered':
          // [SCENE] Set Source also fires for the world map and panels, so only use it when the area id is unknown.
          return areaInfo(s.areaId) || s.zone === e.zone ? s : { ...s, zone: e.zone };
        case 'build':
          return { ...s, gameBuild: e.rev as number };
        case 'passive': {
          const k = charKey(s);
          const cur = new Set(s.passives[k] ?? []);
          if (e.on) cur.add(e.name); else cur.delete(e.name);
          return { ...s, passives: { ...s.passives, [k]: [...cur] }, feed: a.live && e.on ? pushFeed(s, `Passive taken: ${e.name}`, 'level') : s.feed };
        }
        case 'points':
          return a.live ? { ...s, feed: pushFeed(s, `+${e.amount} ${e.kind} skill point${e.amount === 1 ? '' : 's'}`, 'level') } : s;
        case 'level': {
          const characters = { ...s.characters, [e.name]: { name: e.name, ascendancy: e.ascendancy, level: e.level } };
          // The first character we see level up becomes "me" unless the user picked someone.
          const me = s.me || e.name;
          return {
            ...s,
            characters,
            me,
            feed: a.live ? pushFeed(s, `${e.name} reached level ${e.level}`, 'level') : s.feed,
          };
        }
        case 'slain':
          return {
            ...s,
            deaths: a.live && e.name === s.me ? s.deaths + 1 : s.deaths,
            feed: a.live ? pushFeed(s, `${e.name} was slain`, 'death') : s.feed,
          };
        case 'joined':
          return { ...s, inArea: [...new Set([...s.inArea, e.name])], feed: a.live ? pushFeed(s, `${e.name} joined the area`, 'party') : s.feed };
        case 'left':
          return { ...s, inArea: s.inArea.filter((n) => n !== e.name) };
        case 'whisper':
        case 'party':
          return a.live ? { ...s, feed: pushFeed(s, `${e.from}: ${e.text}`, e.type) } : s;
      }
      return s;
    }
  }
}

const Ctx = createContext<{ s: State; d: React.Dispatch<Action> } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, d] = useReducer(reducer, undefined, initial);

  useEffect(() => {
    const out: any = {};
    for (const k of persisted) out[k] = s[k];
    localStorage.setItem(LS_KEY, JSON.stringify(out));
  }, [s.classId, s.buildId, s.manualLevel, s.me, s.checked, s.tab, s.passives, s.owned]);

  useEffect(() => {
    const offs = [
      bridge.onLogStatus((log) => d({ type: 'set', patch: { log } })),
      bridge.onLogHistory((h) => {
        // Guess which character is you: the one with the most level-ups in recent history
        // (party members' level-ups are logged too). You can change it on the Party tab.
        const counts = new Map<string, number>();
        h.forEach((e) => e.type === 'level' && counts.set(e.name as string, (counts.get(e.name as string) ?? 0) + 1));
        const guess = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        if (guess) d({ type: 'guessMe', name: guess });
        h.forEach((e) => d({ type: 'log', e, live: false }));
      }),
      bridge.onLogEvent((e) => d({ type: 'log', e, live: true })),
      bridge.onItemCopied((text) => d({ type: 'item', text })),
      bridge.onClickThrough((on) => d({ type: 'set', patch: { clickThrough: on } })),
    ];
    return () => offs.forEach((f) => f());
  }, []);

  const v = useMemo(() => ({ s, d }), [s]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider missing');
  return v;
}

/** Character level: from the log if we know it, else the manual value. */
export function isTown(areaId: string) { return !!areaInfo(areaId)?.t || /town|hideout/i.test(areaId); }

export function useLevel() {
  const { s } = useStore();
  return s.characters[s.me]?.level ?? s.manualLevel;
}

/** Gems ticked as owned and passives taken (from the log) for the current character. */
export function useMine() {
  const { s } = useStore();
  const k = charKey(s);
  return { owned: new Set(s.owned[k] ?? []), passives: new Set((s.passives[k] ?? []).map((n) => n.toLowerCase())) };
}
