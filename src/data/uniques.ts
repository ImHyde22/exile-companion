// Every unique in the current game files (mods from the PoE2 wiki where documented),
// plus a few general picks that are good for any new Shadow or Monk.
import type { UniqueItem, UniquePick } from '../lib/types';
import raw from './generated/uniques.json';

export const uniqueCatalog = raw as UniqueItem[];

export const extraUniques: UniquePick[] = [
  { name: 'Goldrim', slot: 'Helmet', when: 'leveling', why: 'Lots of resistances on a low-level helmet. Great for any new character.' },
  { name: 'Wanderlust', slot: 'Boots', when: 'leveling', why: 'Movement speed + Energy Shield; can\'t be slowed. Any Dex/Int character.' },
  { name: 'Foxshade', slot: 'Body Armour', when: 'leveling', why: 'Evasion and movement speed for Dex characters.' },
  { name: "Lavianga's Spirits", slot: 'Mana Flask', when: 'leveling', why: 'Strong mana flask for mana-hungry skills.' },
];
