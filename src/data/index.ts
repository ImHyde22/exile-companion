import type { Build, ClassId, Gem, SkillSetup, UniquePick, UniqueItem, Zone, Act } from '../lib/types';
import { gems } from './gems';
import { classes } from './classes';
import { shadowBuilds } from './builds/shadow';
import { monkBuilds } from './builds/monk';
import { acts } from './campaign';
import { extraUniques, uniqueCatalog } from './uniques';

export { gems, classes, acts, uniqueCatalog };
export { meta } from './meta';
export { partyTips } from './party';

export const builds: Build[] = [...shadowBuilds, ...monkBuilds];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const gemIndex = new Map(gems.map((g) => [norm(g.name), g]));
export function findGem(name: string): Gem | undefined {
  return gemIndex.get(norm(name)) ?? gemIndex.get(norm(name.replace(/ (I|II|III|IV|V)$/, '')));
}

export const allUniques: UniquePick[] = (() => {
  const m = new Map<string, UniquePick>();
  for (const u of extraUniques) m.set(norm(u.name), u);
  for (const b of builds) for (const u of b.uniques) if (!m.has(norm(u.name)) || (!m.get(norm(u.name))!.mods && u.mods)) m.set(norm(u.name), u);
  return [...m.values()];
})();
const catalogIndex = new Map(uniqueCatalog.map((u) => [norm(u.name), u]));
export function findItem(name: string): UniqueItem | undefined { return catalogIndex.get(norm(name)); }
export type UniqueInfo = UniquePick & { item?: UniqueItem };
const uniqueIndex = new Map<string, UniqueInfo>(allUniques.map((u) => [norm(u.name), { ...u, item: findItem(u.name) }]));
export function findUnique(name: string): UniqueInfo | undefined { return uniqueIndex.get(norm(name)); }

export function buildsFor(classId: ClassId) { return builds.filter((b) => b.classId === classId); }
export function activeBuild(classId: ClassId, id: string): Build | undefined {
  const list = buildsFor(classId);
  return list.find((b) => b.id === id) ?? list[0];
}

export function currentStep(b: Build, level: number) {
  const past = b.leveling.filter((s) => s.level <= level);
  return past[past.length - 1] ?? b.leveling[0];
}
/** Everything you should have on your skill bar at this level: each step adds or changes skills,
 *  and earlier ones carry over until a step drops them. `added` / `changed` are what the current step did. */
export function loadout(b: Build, level: number) {
  const cur = currentStep(b, level);
  const bar = new Map<string, SkillSetup>();
  let before = new Map<string, SkillSetup>();
  for (const st of b.leveling) {
    if (st.level > cur.level) break;
    if (st === cur) before = new Map(bar);
    for (const d of st.drop ?? []) bar.delete(d);
    for (const su of st.setups) {
      const old = bar.get(su.skill);
      // A step that only names the skill keeps its earlier supports.
      bar.set(su.skill, old && !su.supports.length ? { ...su, supports: old.supports, note: su.note ?? old.note } : su);
    }
  }
  const added = new Set<string>(), changed = new Set<string>();
  for (const [k, su] of bar) {
    const was = before.get(k);
    if (!was) added.add(k);
    else if (was.supports.join() !== su.supports.join()) changed.add(k);
  }
  const dropped = (cur.drop ?? []).filter((d) => before.has(d));
  // New and changed skills first, then the rest in the order you got them.
  const setups = [...bar.values()].sort((a, c) => +(added.has(c.skill) || changed.has(c.skill)) - +(added.has(a.skill) || changed.has(a.skill)));
  return { step: cur, setups, added, changed, dropped };
}

export function nextStep(b: Build, level: number) {
  return b.leveling.find((s) => s.level > level);
}

const zoneIndex = (() => {
  const m = new Map<string, { zone: Zone; act: Act; index: number }>();
  acts.forEach((act) => act.zones.forEach((zone, index) => {
    m.set(norm(zone.name), { zone, act, index });
    zone.ids?.forEach((id) => m.set(norm(id), { zone, act, index }));
  }));
  return m;
})();
export function findZone(nameOrId: string) { return zoneIndex.get(norm(nameOrId)); }

/**
 * Experience penalty (same formula family as PoE1; PoE2 uses it in the campaign and maps).
 * Returns a multiplier 0..1 and whether you're over/under levelled.
 */
export function xpPenalty(level: number, areaLevel: number) {
  if (!areaLevel) return { mult: 1, diff: 0, safe: 0 };
  const safe = 3 + Math.floor(level / 16);
  const diff = Math.abs(level - areaLevel);
  const eff = Math.max(diff - safe, 0);
  const mult = eff === 0 ? 1 : Math.pow((level + 5) / (level + 5 + Math.pow(eff, 2.5)), 1.5);
  return { mult, diff: level - areaLevel, safe };
}
