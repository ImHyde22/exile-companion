// All skill, spirit and support gems, generated from the game files (scripts/fetch-data.mjs),
// plus hand-written companion tips for the ones Shadow and Monk players actually use.
import type { ClassId, Gem } from '../lib/types';
import raw from './generated/gems.json';
import pictures from './generated/pictures.json';

const PICS = pictures as Record<string, string>;

type RawGem = Omit<Gem, 'classes' | 'tip'> & { groups: string[] };

/** Companion tips: when / why to use a gem. Keyed by exact gem name. */
const TIPS: Record<string, string> = {
  // ---- Shadow: daggers
  Shroud: 'Your starting dash. Enters Stealth and Blinds. If it is on cooldown, kill anything to reset it. Keep its gem level low early: higher levels cost more mana. Hotfix note (Dec 12): temporarily cannot kill enemies itself.',
  'Viper Strike': 'Early poison stab. Ambushing from Stealth empowers your next 3 melee attacks. Fine filler until Blade of Night / traps take over.',
  'Ethereal Knives': 'Thrown from Stealth it does not break Stealth and applies strong Spectral Impales: great boss opener.',
  'Blade of Night': 'Assassin clear skill. Ambush with it from Shroud to dash in and hit the whole pack, marking them with Engulfed in Darkness.',
  'Shadow Extraction': 'Consumes Engulfed in Darkness to summon Shades that backstab. Expensive mana: limit its gem level if you run dry.',
  'Shadow Assault': 'Assassin boss button: three strikes, the last sends all your Shades dashing through the target. Link Crescendo I.',
  'Whirling Blades': 'Spinning knife volley that Impales hard. Alternative dagger clear skill.',
  Eclipse: 'Level 52 Glory skill: all attacks count as Ambushes while your Darkness lasts. The Assassin endgame engine.',
  'Blade Vortex': 'Channel to rip Impales out of enemies into orbiting blades. Infiltrator dagger option.',
  "Viper's Bite": 'Poison dagger payoff: converts Poison to Necrotic Poison. Core of poison Assassins.',
  // ---- Shadow: traps
  'Shrapnel Trap': 'Free on every trap weapon, costs no mana. Each hit Impales 3 times: drop a few before a boss so your other hits extract them.',
  'Freezing Trap': 'Very high freeze buildup, and extracting Impales fires Ice Fragments. Freeze first, then Concussive Trap.',
  'Concussive Trap': 'Hits Frozen enemies with a huge Icy Blast (about 3.5x normal damage). The main campaign damage skill for trappers.',
  'Fire Trap': 'Ignites and is a Detonator: sets off your other traps. Good for clear in Acts 2-4.',
  'Electrocution Trap': 'Electrifies Impales on enemies for extra lightning damage when they are extracted.',
  Detonate: 'Sets off all your traps in order. The only way to trigger traps while you are in Stealth.',
  'Null Trap': 'Chaos clear trap that Engulfs enemies in Darkness. Replaces Fire Trap at level 52 in the trapper route.',
  'Cluster Trap': 'Level 52 big AoE impale bombs. Very mana hungry: get mana on kill / leech or Conservative Casting.',
  'Contingency Plan': 'Boss buff: lets you throw extra traps at once. Use it before big fights.',
  'Scrap Collector': 'Spirit gem for trappers: detonations leave scrap; 4 scrap = an extra trap use.',
  'Jagged Edge': 'Spirit gem for dagger builds: extracting Impales adds shards of physical damage to your melee hits.',
  'Herald of Ice': 'Shattered enemies explode. Free screen clear for any cold build (Freezing Trap, Monk ice). First Spirit gem after the King in the Mists.',
  'Herald of Thunder': 'Second herald for lightning Monks: Act 3 Spirit unlocks it.',
  'Frost Bomb': 'Lowers cold resistance (Exposure). Throw it at every boss before your big hits.',
  'Freezing Mark': 'Mark that makes the target freeze far easier. Use on bosses from level 22.',
  'Elemental Weakness': 'Curse: lower elemental resistances. Strong on bosses; needs Intelligence for higher levels.',
  Thunderstorm: 'Makes enemies Drenched, which helps freezes and shocks. Leveling helper, drop it later.',
  'Ghost Dance': 'Simple defensive Spirit gem for Evasion builds: recover Energy Shield when you evade.',
  // ---- Monk
  'Falling Thunder': 'Monk main spender: slam that fires one lightning projectile volley per Power Charge consumed. Build charges first, then slam.',
  'Killing Palm': 'Culls low-life enemies and gives Power Charges. Your first charge builder.',
  'Frozen Locus': 'Leaves an Ice Crystal; break it (Wind Blast / Storm Wave) for an icy explosion. Great Act 1 clear.',
  'Wind Blast': 'Ranged gust that knocks back and Dazes; detonates Frozen Locus crystals.',
  'Glacial Cascade': 'Icy fissure that hits Frozen enemies very hard. Cold leveling skill.',
  'Tempest Bell': 'Build Combo with other skills, then drop a bell that pulses when you hit it. Needs Combo before it works.',
  'Ice Strike': 'Fast cold combo strikes; every third is a big hit.',
  'Tempest Flurry': 'Fast lightning combo; the finisher calls down a Shocking bolt.',
  'Storm Wave': 'Long lightning fissure. Monk bread-and-butter from level 22: overlap fissures on bosses.',
  'Siphoning Strike': 'Consumes Shock for a lightning shockwave and gives a Power Charge. Do NOT link Rapid Attacks to it.',
  'Wave of Frost': 'Backflip and freezing wave: instantly freezes enemies Primed for Freeze.',
  'Charged Staff': 'Spend Power Charges to add lightning shockwaves to your staff attacks.',
  'Hand of Chayula': 'Meta gem: dash-strike that triggers socketed Marks. Put Freezing Mark + Elemental Weakness in it.',
  'Shattering Palm': 'Level 41 clear: coats packs in ice shards that shatter into explosions with Herald of Ice.',
  'Whirling Assault': 'Spin-to-win advancing strikes. Endgame Falling Thunder Monks use it with Culmination II.',
  'Flicker Strike': 'Teleporting strikes that eat Power Charges. Level 52.',
  'Vaulting Impact': 'Leap slam: movement plus extra damage to Dazed enemies.',
  'Staggering Palm': 'Dash and heavy-stun; gives your staff attacks extra projectiles for a while.',
  'Mantra of Destruction': 'Spend Combo to empower your next staff attack with chaos damage.',
  'Gathering Storm': 'Channel, then dash with lightning. Level 52 mobility/damage.',
  Devour: 'Charge builder used by the Falling Thunder route from level 14.',
  'Wing Blast': 'Charge builder used by the Falling Thunder route in Act 1.',
  Entangle: 'Early utility: holds enemies in place. Drop it once you have better skills.',
  Pounce: 'Mobility leap (needs a Talisman in your second weapon set).',
  // ---- supports both classes use a lot
  'Elemental Armament I': 'More elemental attack damage. The default damage support for Monk lightning/ice and trap builds early.',
  'Elemental Armament II': 'Upgrade of Elemental Armament I: swap it in once available.',
  'Concentrated Area': 'Smaller area, more damage. Put it on your boss skill.',
  'Magnified Area I': 'Bigger area for clear skills.',
  'Ice Bite I': 'Adds cold damage against Frozen enemies. Freeze builds love it.',
  'Rapid Attacks I': 'More attack speed, less damage per hit.',
  'Brutality I': 'More physical damage (1.0: no chaos penalty). Do not confuse with higher Brutality tiers.',
  'Rearm I': 'Traps re-arm once after triggering: free extra trap hits.',
  'Rage I': 'Monk only: Rage support. NEVER on a Shadow: Rage shares the bar with Darkness.',
  Conceal: 'On Shroud: generates Darkness for your Ambushes.',
  'Crescendo I': 'On Shadow Assault: final strike triggers twice.',
  'Culmination II': 'Required on Whirling Assault for Ailith\'s Chimes to work.',
  'Prolonged Duration I': 'Longer duration: marks, curses, buffs.',
};

/** Ascendancy- and item-granted skills that aren't normal gems but show up in builds. */
const GRANTED: RawGem[] = [
  { name: 'Shrapnel Trap', icon: 'icons/slots/trap.webp', kind: 'skill', color: 'dex', tags: ['Attack', 'Trigger', 'Trap', 'Area', 'Hazard'], level: 1, groups: ['Dagger & Trap'], description: 'Granted by every Trap weapon. Throw a Trap that sprays shards of metal when Triggered, damaging and Impaling nearby enemies.', stats: ['Impales 3 times per hit', '150% more Impale Magnitude', 'No mana cost', '3 second cooldown, 4 uses'] },
  { name: 'Release Toxins', icon: 'icons/slots/trap.webp', kind: 'skill', color: 'dex', tags: ['Attack', 'Trigger', 'Area', 'Fire', 'Chaos', 'Duration'], level: 16, groups: ['Dagger & Trap'], description: 'Granted by Urn Trap and Amphora Trap bases. Releases a poisonous gas cloud; a Detonator makes it explode.' },
  { name: 'Dart Traps', icon: 'icons/slots/trap.webp', kind: 'skill', color: 'dex', tags: ['Attack', 'Trap', 'Hazard', 'Projectile', 'Poison'], level: 1, groups: ['Dagger & Trap'], description: 'Granted by the Infiltrator node Target: The Lord\'s Labyrinth. Trigger Dart Traps when one of your Hazards detonates; the darts Poison and Maim and extract Impales.', stats: ['Cannot be socketed with Jeweller\'s Orbs (ascendancy skill): gains links at levels 35 / 65 / 90'] },
  { name: 'Hollow Focus', icon: 'icons/slots/quarterstaff.webp', kind: 'spirit', color: 'dex', tags: ['Buff', 'Persistent', 'Area'], level: 1, groups: ['Quarterstaff'], description: 'Granted by the Martial Artist node Hollow Focus Technique. While active, ethereal bells periodically appear near you (up to 3). Your Hits destroy a bell in a shockwave that Heavy Stuns Primed enemies. Bells are always Critically Hit and can be Culled.' },
  { name: 'Into the Breach', kind: 'spirit', color: 'int', tags: ['Persistent', 'Remnant', 'Chaos'], level: 1, groups: ['Quarterstaff'], description: 'Granted by the Acolyte of Chayula node Waking Dream. Creates a Breach around you that spawns Flames of Chayula: red leeches Life, blue leeches Mana, purple grants damage as extra Chaos.' },
  { name: 'Herald of Chayula', kind: 'spirit', color: 'int', tags: ['Buff', 'Persistent', 'Herald', 'Chaos'], level: 1, groups: ['Quarterstaff'], description: 'Granted by the Acolyte of Chayula node Herald of the Dreamer. While active, your Hits inflict Decay; enemies that die while Decaying explode for Chaos damage, which can chain through a whole pack.' },
  { name: 'Archon of Chayula', kind: 'skill', color: 'int', tags: ['Buff', 'Chaos', 'Sustained'], level: 1, groups: ['Quarterstaff'], description: 'Granted by the Acolyte of Chayula node Archon of Chayula. Build Glory by dealing Chaos damage; at 100 Glory become his Archon: 20% more Physical and Chaos damage, Wither on hit and chaos tornadoes.' },
  { name: 'Scapegoat', kind: 'skill', color: 'dex', tags: ['Buff', 'Shade'], level: 1, groups: ['Dagger & Trap'], description: 'Granted by the Infiltrator node Perfect Crime. Creates a Shade near you when hit; 20% of hit damage is taken from your nearest Shade first.' },
  { name: 'Into the Shadows', kind: 'skill', color: 'dex', tags: ['Buff', 'Stealth', 'Shade'], level: 1, groups: ['Dagger & Trap'], description: 'Granted by the Assassin node Into the Shadows. When you are hit, enter Stealth and leave a Shade behind.' },
  { name: "Assassin's Mark", kind: 'skill', color: 'dex', tags: ['Mark', 'Duration'], level: 1, groups: ['Dagger & Trap'], description: 'Granted by the Assassin node Marked for Death. Marks a target to take more critical damage.' },
];

const CLASS_GROUPS: Record<ClassId, string[]> = { shadow: ['Dagger & Trap'], monk: ['Quarterstaff'] };
/** Gems from other weapon groups that these builds use anyway. */
const ALSO: Record<ClassId, string[]> = {
  shadow: ['Herald of Ice', 'Frost Bomb', 'Freezing Mark', 'Elemental Weakness', 'Thunderstorm', 'Ghost Dance', 'Wind Dancer', 'Despair', 'Plague Bearer', 'Herald of Plague', 'Gas Arrow', 'Sandblast'],
  monk: ['Shroud', 'Blade of Night', 'Shadow Assault', 'Ethereal Knives', 'Eclipse', 'Viper Strike', 'Despair', 'Withering Presence', 'Wind Dancer', 'Frost Bomb', 'Freezing Mark', 'Elemental Weakness', 'Ghost Dance', 'Devour', 'Wing Blast', 'Rend', 'Entangle', 'Pounce', 'Poisonburst Arrow', 'Vine Arrow', 'Toxic Growth', 'Gas Arrow', 'Plague Bearer', 'Herald of Plague', 'Charge Regulation'],
};

export const gems: Gem[] = [...(raw as RawGem[]), ...GRANTED]
  .filter((g, i, a) => a.findIndex((x) => x.name === g.name) === i)
  .map((g) => {
    const classes = (Object.keys(CLASS_GROUPS) as ClassId[]).filter(
      (c) => g.groups?.some((x) => CLASS_GROUPS[c].includes(x)) || ALSO[c].includes(g.name),
    );
    // Ascendancy-granted skills have no gem art in the game files; use the wiki's skill icon when there is one.
    // Ascendancy skills: the real skill icon from poe2db (lower-case key), else the wiki's, else the export's.
    const icon = PICS[`skills:${g.name.toLowerCase()}`] ?? PICS[`skills:${g.name}`] ?? g.icon;
    return { ...g, icon, classes, tip: TIPS[g.name] };
  });
