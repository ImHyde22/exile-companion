export type ClassId = 'shadow' | 'monk';
export type GemColor = 'str' | 'dex' | 'int' | 'white';
export type GemKind = 'skill' | 'support' | 'spirit' | 'meta';

export interface Gem {
  name: string;
  kind: GemKind;
  color: GemColor;
  tags: string[];
  /** Character level the gem can first be used at (gem tier unlock). */
  level: number;
  /** In-game style description. */
  description: string;
  /** Extra stat lines shown in blue, like the in-game tooltip. */
  stats?: string[];
  /** Which of our classes care about this gem. */
  classes: ClassId[];
  /** Companion note: when/why you'd use it. */
  tip?: string;
  /** Weapon it needs, if any. */
  weapon?: string;
  /** Cost / reservation line, e.g. "Cost: 9 Mana" or "Reservation: 30 Spirit". */
  cost?: string;
  icon?: string;
  tier?: number;
  groups?: string[];
  lineage?: boolean;
}

export interface SkillSetup {
  skill: string;
  supports: string[];
  note?: string;
}

export interface LevelStep {
  level: number;
  title: string;
  /** Skills added or changed at this step. Earlier skills carry over unless listed in drop. */
  setups: SkillSetup[];
  /** Skills to remove from your bar at this step. */
  drop?: string[];
  notes?: string[];
}

export interface WantedStat {
  /** Shown text, e.g. "+# to maximum Life". */
  label: string;
  /** Small picture shown before the stat. */
  icon?: string;
  /** What the line looks like on an item and why it matters. */
  hint?: string;
  /** Regex source matched against item mod lines (case-insensitive). */
  match: string;
  /** 3 = must have, 2 = great, 1 = nice. */
  weight: 1 | 2 | 3;
}

export interface GearSlot {
  slot: SlotId;
  base?: string;
  stats: WantedStat[];
  note?: string;
}

export type SlotId =
  | 'weapon' | 'offhand' | 'helmet' | 'body' | 'gloves' | 'boots' | 'belt' | 'ring' | 'amulet' | 'jewel';

export interface UniquePick {
  /** The mod lines whose rolls matter for this build, in plain words (e.g. "highest % increased Evasion"). */
  look?: string[];
  name: string;
  slot: string;
  when: 'leveling' | 'early maps' | 'endgame' | 'any';
  why: string;
  mods?: string[];
}

export interface UniqueItem {
  name: string;
  base: string;
  cls: string;
  req: number;
  implicit: string[];
  mods: string[];
  flavour: string;
  icon?: string;
}

export interface PassiveStep {
  name: string;
  kind: 'keystone' | 'notable' | 'cluster' | 'ascendancy' | 'travel';
  why: string;
  when?: string;
}

export interface Build {
  id: string;
  classId: ClassId;
  name: string;
  ascendancy: string;
  tagline: string;
  /** What the build accomplishes, in plain words. */
  summary: string;
  howItWorks: string[];
  playstyle: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  budget: string;
  strengths: string[];
  weaknesses: string[];
  leveling: LevelStep[];
  endgame: SkillSetup[];
  passives: PassiveStep[];
  ascendancyOrder: { name: string; effect: string; lab: string }[];
  gear: GearSlot[];
  uniques: UniquePick[];
  flasks: string[];
  defences: string[];
  mistakes: string[];
  sources: { label: string; url: string }[];
  /** How popular / proven: e.g. "Top 3 Shadow build on poe.ninja (Dec 2026)". */
  proof: string;
}

export interface Ascendancy {
  name: string;
  summary: string;
  beginner: 'great' | 'ok' | 'hard';
  nodes: { name: string; effect: string; notable?: boolean }[];
}

export interface GameClass {
  id: ClassId;
  name: string;
  attributes: string;
  weapons: string;
  identity: string;
  startingSkill: string;
  ascendancies: Ascendancy[];
  tips: string[];
}

export interface Zone {
  name: string;
  areaLevel?: number;
  ids?: string[];
  boss?: string;
  reward?: string;
  /** How the reward is obtained: kill a boss, hand in a quest item, make a choice, or clear an ascendancy trial. */
  rkind?: 'boss' | 'item' | 'choice' | 'trial';
  /** Step-by-step: where to go and what to do for the reward. */
  how?: string;
  /** Wiki name of the boss to show a picture of. */
  pic?: string;
  /** Something you need from elsewhere before you can get the reward. */
  needs?: string;
  note?: string;
  optional?: boolean;
}

export interface Act {
  name: string;
  title?: string;
  zones: Zone[];
}

export interface LogEvent {
  type: 'area' | 'entered' | 'level' | 'slain' | 'joined' | 'left' | 'whisper' | 'party' | 'points' | 'passive' | 'build';
  [k: string]: unknown;
}
