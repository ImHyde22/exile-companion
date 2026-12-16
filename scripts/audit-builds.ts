// Checks every build (Shadow AND Monk) has what the UI relies on: gem art, passive icons + effects,
// unique art + "look for" rolls, stat icons and an ascendancy colour. Run with `npm run audit`.
// Exits with code 1 when something is missing, so `npm run check` fails loudly.
import fs from 'fs';
import { shadowBuilds } from '../src/data/builds/shadow';
import { monkBuilds } from '../src/data/builds/monk';
import { findGem, findUnique } from '../src/data';
import { ascColor } from '../src/components/Asc';
import P from '../src/data/generated/passives.json';

const passives = P as Record<string, { stats: string[]; icon?: string }>;
const exists = (rel?: string) => !!rel && fs.existsSync('public/' + rel);
// Not single tree nodes, so no icon or effect is expected.
const HINT = /^(Search the tree|Jewel socket)/;

let bad = 0;
for (const b of [...shadowBuilds, ...monkBuilds]) {
  const issues: string[] = [];
  if (ascColor(b.ascendancy) === '#c8a96a') issues.push(`no ascendancy colour for "${b.ascendancy}" (src/components/Asc.tsx)`);

  const gems = new Set<string>();
  for (const st of b.leveling) {
    for (const su of st.setups) [su.skill, ...su.supports].forEach((g) => gems.add(g));
    (st.drop ?? []).forEach((g) => gems.add(g));
  }
  for (const su of b.endgame) [su.skill, ...su.supports].forEach((g) => gems.add(g));
  // A skill in a support slot (or a support used as a skill) is a data mistake.
  for (const su of [...b.leveling.flatMap((st) => st.setups), ...b.endgame]) {
    if (findGem(su.skill)?.kind === 'support') issues.push(`support used as a skill: ${su.skill}`);
    // Meta gems (Hand of Chayula, Pounce, Cast on …) hold skills such as Marks and Curses: those are allowed.
    if (findGem(su.skill)?.kind !== 'meta') for (const s of su.supports) { const k = findGem(s)?.kind; if (k && k !== 'support') issues.push(`${k} gem in a support slot: ${su.skill} → ${s}`); }
  }
  for (const g of gems) {
    const x = findGem(g);
    if (!x) issues.push(`gem not found: ${g}`);
    else if (!exists(x.icon)) issues.push(`gem without icon: ${g}`);
  }

  for (const x of b.passives) {
    if (HINT.test(x.name)) continue;
    const d = passives[x.name.replace(/\s*\(.*\)$/, '')];
    if (!d) issues.push(`passive not in data (run npm run data): ${x.name}`);
    else {
      if (!d.stats.length) issues.push(`passive without effect text: ${x.name}`);
      if (!exists(d.icon)) issues.push(`passive without icon: ${x.name}`);
    }
  }
  const hints = b.passives.filter((x) => HINT.test(x.name)).length;
  if (hints > b.passives.length / 3) issues.push(`${hints} of ${b.passives.length} passives are search hints, not real nodes`);

  for (const u of b.uniques) {
    if (u.slot === 'Support gem') continue;
    const f = findUnique(u.name);
    if (!f?.item) { if (!/augment/i.test(u.slot)) issues.push(`unique not found: ${u.name}`); continue; }
    if (!exists(f.item.icon)) issues.push(`unique without art: ${u.name}`);
    if (!u.look?.length) issues.push(`unique without "look for" rolls: ${u.name}`);
  }
  for (const g of b.gear) for (const s of g.stats) if (!s.icon) issues.push(`stat without icon: ${g.slot} / ${s.label}`);

  bad += issues.length;
  console.log(`${issues.length ? '✗' : '✓'} ${b.id} (${b.ascendancy})${issues.map((i) => '\n    ' + i).join('')}`);
}
if (bad) { console.log(`\n${bad} problem(s)`); process.exit(1); }
console.log('\nall builds complete');
