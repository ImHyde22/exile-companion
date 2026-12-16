// Parses the text the game puts on the clipboard when you press Ctrl+C (or Ctrl+Alt+C) on an item,
// and scores it against what your build wants for that slot.
import type { Build, GearSlot, SlotId } from './types';

export type ModSource = 'explicit' | 'implicit' | 'rune' | 'enchant' | 'crafted' | 'fractured' | 'desecrated';
export interface ItemMod {
  text: string;
  /** Text with "(10-20)" ranges from Ctrl+Alt+C removed. */
  clean: string;
  source: ModSource;
  tier?: string;
  values: number[];
}
export interface ParsedItem {
  itemClass: string;
  rarity: string;
  name: string;
  base: string;
  itemLevel?: number;
  requires?: string;
  quality?: number;
  props: string[];
  mods: ItemMod[];
  corrupted: boolean;
  unidentified: boolean;
  sockets?: string;
  slot: SlotId | null;
  raw: string;
}

const CLASS_TO_SLOT: [RegExp, SlotId][] = [
  [/body armou?rs?/i, 'body'],
  [/helmets?/i, 'helmet'],
  [/gloves/i, 'gloves'],
  [/boots/i, 'boots'],
  [/belts?/i, 'belt'],
  [/rings?/i, 'ring'],
  [/amulets?/i, 'amulet'],
  [/jewels?/i, 'jewel'],
  [/foci|focus|shields?|bucklers?|quivers?/i, 'offhand'],
  [/quarterstav|staves|staff|claws?|daggers?|swords?|maces?|axes?|spears?|flails?|sceptres?|wands?|bows?|crossbows?|talisman/i, 'weapon'],
];

export function slotFor(itemClass: string): SlotId | null {
  for (const [rx, slot] of CLASS_TO_SLOT) if (rx.test(itemClass)) return slot;
  return null;
}

const SUFFIX_RX = /\s*\((implicit|rune|enchant|crafted|fractured|desecrated|augmented)\)\s*$/i;

export function parseItem(raw: string): ParsedItem | null {
  const text = raw.replace(/\r/g, '').trim();
  if (!/^Item Class: /m.test(text)) return null;
  const sections = text.split(/\n-{8}\n?/).map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean));
  const head = sections[0] ?? [];
  const itemClass = head.find((l) => l.startsWith('Item Class:'))?.slice(11).trim() ?? '';
  const rarity = head.find((l) => l.startsWith('Rarity:'))?.slice(7).trim() ?? '';
  const names = head.filter((l) => !l.includes(':'));
  const item: ParsedItem = {
    itemClass,
    rarity,
    name: names[0] ?? '',
    base: names[1] ?? names[0] ?? '',
    props: [],
    mods: [],
    corrupted: false,
    unidentified: false,
    slot: slotFor(itemClass),
    raw: text,
  };

  let pendingTier: string | undefined;
  let pendingSource: ModSource | undefined;
  for (const sec of sections.slice(1)) {
    pendingSource = undefined;
    for (const line of sec) {
      if (line === 'Corrupted') { item.corrupted = true; continue; }
      if (line === 'Unidentified') { item.unidentified = true; continue; }
      let m: RegExpMatchArray | null;
      if ((m = line.match(/^Item Level: (\d+)/))) { item.itemLevel = +m[1]; continue; }
      if ((m = line.match(/^Requires:? (.*)/))) { item.requires = m[1]; continue; }
      if ((m = line.match(/^Quality.*?: \+?(\d+)%/))) { item.quality = +m[1]; item.props.push(line); continue; }
      if ((m = line.match(/^Sockets: (.*)/))) { item.sockets = m[1]; continue; }
      // Ctrl+Alt+C header lines: { Prefix Modifier "Hale" (Tier: 4) — Life }
      if ((m = line.match(/^\{\s*(.*?)\s*\}$/))) {
        const t = m[1].match(/Tier: (\d+)/);
        pendingTier = t ? `T${t[1]}` : undefined;
        const head = m[1].toLowerCase();
        pendingSource = head.startsWith('implicit') ? 'implicit'
          : head.startsWith('fractured') ? 'fractured'
          : head.startsWith('desecrated') ? 'desecrated'
          : head.startsWith('crafted') ? 'crafted' : undefined;
        continue;
      }
      if (/^[A-Z][A-Za-z ]+: /.test(line) && !/^Adds|^Grants/.test(line)) { item.props.push(line); continue; }
      if (/^".*"$/.test(line) || /^Place into|^Right click|^Can be/.test(line)) continue; // flavour / usage text
      const sm = line.match(SUFFIX_RX);
      const source = (sm ? (sm[1].toLowerCase() === 'augmented' ? 'explicit' : sm[1].toLowerCase()) : pendingSource ?? 'explicit') as ModSource;
      const body = line.replace(SUFFIX_RX, '');
      const clean = body.replace(/(\d+(?:\.\d+)?)\(\d+(?:\.\d+)?-\d+(?:\.\d+)?\)/g, '$1');
      const values = [...clean.matchAll(/-?\d+(?:\.\d+)?/g)].map((x) => +x[0]);
      item.mods.push({ text: clean, clean, source, tier: pendingTier, values });
      pendingTier = undefined;
      // a header applies to the lines right after it until the next header; implicit sections end at '--------'
    }
  }
  // Flavour text on uniques sits in its own section after the mods; drop obvious prose.
  item.mods = item.mods.filter((m) => !/^[A-Z][a-z]+(,| )[^%+\d]*[.!?]$/.test(m.clean) || /\d/.test(m.clean));
  return item;
}

export interface StatHit {
  stat: GearSlot['stats'][number];
  mod?: ItemMod;
}
export interface ItemVerdict {
  slot: SlotId | null;
  gear?: GearSlot;
  hits: StatHit[];
  misses: StatHit[];
  score: number; // 0..100
  verdict: 'great' | 'good' | 'meh' | 'skip' | 'unknown';
  totals: { life: number; es: number; resists: number; chaos: number; move: number; spirit: number };
}

export function judgeItem(item: ParsedItem, build: Build | undefined): ItemVerdict {
  const totals = { life: 0, es: 0, resists: 0, chaos: 0, move: 0, spirit: 0 };
  for (const m of item.mods) {
    const c = m.clean;
    const v = m.values[0] ?? 0;
    if (/to maximum Life$/i.test(c)) totals.life += v;
    else if (/to maximum Energy Shield$/i.test(c)) totals.es += v;
    else if (/to all Elemental Resistances/i.test(c)) totals.resists += v * 3;
    else if (/to (Fire|Cold|Lightning) and (Fire|Cold|Lightning) Resistances/i.test(c)) totals.resists += v * 2;
    else if (/to (Fire|Cold|Lightning) Resistance/i.test(c)) totals.resists += v;
    if (/to Chaos Resistance/i.test(c)) totals.chaos += v;
    if (/increased Movement Speed/i.test(c)) totals.move += v;
    if (/to Spirit/i.test(c)) totals.spirit += v;
  }
  const gear = build?.gear.find((g) => g.slot === item.slot);
  if (!gear) return { slot: item.slot, hits: [], misses: [], score: 0, verdict: 'unknown', totals };

  const hits: StatHit[] = [];
  const misses: StatHit[] = [];
  for (const stat of gear.stats) {
    const rx = new RegExp(stat.match, 'i');
    const mod = item.mods.find((m) => rx.test(m.clean));
    (mod ? hits : misses).push({ stat, mod });
  }
  const max = gear.stats.reduce((a, s) => a + s.weight, 0) || 1;
  const got = hits.reduce((a, h) => a + h.stat.weight, 0);
  const mustMissing = misses.some((m) => m.stat.weight === 3);
  let score = Math.round((got / max) * 100);
  if (mustMissing) score = Math.min(score, 45);
  const verdict = score >= 70 ? 'great' : score >= 45 ? 'good' : score >= 25 ? 'meh' : 'skip';
  return { slot: item.slot, gear, hits, misses, score, verdict, totals };
}
