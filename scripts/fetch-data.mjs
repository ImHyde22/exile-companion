// Builds the companion's game data from the game's own files (via RePoE) and the PoE2 wiki.
//   node scripts/fetch-data.mjs          (downloads into .cache/, writes src/data/generated/*.json and public/icons/)
//   node scripts/fetch-data.mjs --no-icons
//
// Sources:
//   RePoE PoE2 export  https://repoe-fork.github.io/poe2/  (gems, skills, world areas, uniques, art)
//   poe2wiki Cargo API https://www.poe2wiki.net (unique item mods; CC BY-NC-SA 3.0)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(ROOT, '.cache');
const OUT = path.join(ROOT, 'src', 'data', 'generated');
const ICONS = path.join(ROOT, 'public', 'icons');
const REPOE = 'https://repoe-fork.github.io/poe2/';
const UA = { 'User-Agent': 'ExileCompanion/0.1 (personal fan overlay; build-time data snapshot)' };
const noIcons = process.argv.includes('--no-icons');

fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

async function cached(name, url, maxAgeH = 24) {
  const file = path.join(CACHE, name);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < maxAgeH * 3600e3) return JSON.parse(fs.readFileSync(file, 'utf8'));
  process.stdout.write(`download ${url} … `);
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  const text = await r.text();
  fs.writeFileSync(file, text);
  console.log(`${(text.length / 1e6).toFixed(1)} MB`);
  return JSON.parse(text);
}

const strip = (s) => (s ?? '').replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2').replace(/\[([^\]]+)\]/g, '$1').replace(/\s+\n/g, '\n').trim();
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// Uncut skill gem tier -> character level needed to use it.
const TIER_LEVEL = { 1: 1, 2: 3, 3: 6, 4: 10, 5: 14, 6: 18, 7: 22, 8: 26, 9: 31, 10: 36, 11: 41, 12: 46, 13: 52, 14: 58, 15: 64, 16: 66 };

// ------------------------------------------------------------------ gems
const skillGems = await cached('skill_gems.json', REPOE + 'skill_gems.min.json');
const skills = await cached('skills.json', REPOE + 'skills.min.json');

const TAG_NAMES = new Set(['grants_active_skill', 'strength', 'dexterity', 'intelligence', 'support']);
const pretty = (t) => t.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

function colorOf(w) {
  const { strength: s = 0, dexterity: d = 0, intelligence: i = 0 } = w ?? {};
  const max = Math.max(s, d, i);
  if (!max) return 'white';
  if ([s, d, i].filter((x) => x === max).length > 1) return d === max ? 'dex' : 'int';
  return s === max ? 'str' : d === max ? 'dex' : 'int';
}

function statLines(sk) {
  if (!sk) return { lines: [], cost: undefined, description: '' };
  const lines = [];
  (sk.stat_sets ?? []).forEach((set, si) => {
    if (si > 0) lines.push(`— ${Array.isArray(set.label) ? set.label[1] : typeof set.label === 'string' && set.label ? strip(set.label) : 'Additional effect'} —`);
    const st = set.static?.stat_text ?? {};
    const lv = set.per_level?.['1']?.stat_text ?? {};
    const order = set.static?.tooltip_order ?? [];
    const all = { ...st, ...lv };
    const keys = Object.keys(all).sort((a, b) => {
      const ia = order.findIndex((o) => a.includes(o)), ib = order.findIndex((o) => b.includes(o));
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
    for (const k of keys) { const t = strip(all[k]); if (t && !lines.includes(t)) lines.push(t); }
  });
  const costs = sk.per_level?.['1']?.costs ?? sk.static?.costs;
  let cost;
  if (costs) {
    const [k, v] = Object.entries(costs)[0] ?? [];
    if (k) cost = /reservation|spirit/i.test(k) ? `Reservation: ${v} Spirit` : `Cost: ${v} ${k}`;
  }
  const spirit = sk.per_level?.['1']?.reservations ?? sk.static?.reservations;
  if (spirit && !cost) { const [k, v] = Object.entries(spirit)[0] ?? []; if (k) cost = `Reservation: ${v} Spirit`; }
  return { lines: lines.filter((l, i, a) => !(l.startsWith('—') && (i === a.length - 1 || a[i + 1].startsWith('—')))).slice(0, 12), cost, description: strip(sk.active_skill?.description) };
}

const gems = [];
const iconJobs = [];
for (const g of Object.values(skillGems)) {
  const name = g.base_item?.display_name;
  if (!name || g.base_item.release_state !== 'released') continue;
  if (/^Coming Soon$|\[DNT/i.test(name)) continue; // placeholder gems in the game files
  if (!g.crafting_level && !g.is_lineage) continue; // not obtainable as a normal gem (monster / granted-only)
  const sk = skills[g.grants_skills?.[0]];
  const tags = g.tags.filter((t) => !TAG_NAMES.has(t)).map(pretty);
  const isSupport = g.gem_type === 'support';
  const isSpirit = g.gem_type === 'spirit' || g.tags.includes('persistent');
  const isMeta = g.tags.includes('meta');
  const { lines, cost, description } = statLines(sk);
  const gem = {
    name,
    kind: isSupport ? 'support' : isMeta ? 'meta' : isSpirit ? 'spirit' : 'skill',
    color: ({ r: 'str', g: 'dex', b: 'int' })[g.color] ?? colorOf(g.requirement_weights),
    tags: isSupport ? ['Support', ...tags] : tags,
    tier: g.crafting_level || 0,
    level: isSupport ? 1 : TIER_LEVEL[g.crafting_level] ?? 1,
    description: isSupport ? strip(g.support_text) : description,
    stats: lines,
    groups: g.crafting_types ?? [],
    lineage: !!g.is_lineage,
    weapon: (sk?.active_skill?.weapon_restrictions ?? []).join(', ') || undefined,
    cost,
  };
  if (g.icon_dds_file) {
    gem.icon = `icons/gems/${slug(name)}.webp`;
    iconJobs.push({ url: REPOE + g.icon_dds_file.replace(/\.dds$/i, '.webp'), file: path.join(ICONS, 'gems', `${slug(name)}.webp`) });
  }
  gems.push(gem);
}
gems.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(OUT, 'gems.json'), JSON.stringify(gems));
console.log(`gems: ${gems.length} (${gems.filter((g) => g.kind === 'skill').length} skills, ${gems.filter((g) => g.kind === 'support').length} supports)`);

// ------------------------------------------------------------------ world areas (Client.txt area id -> name, act, level)
const areas = await cached('world_areas.json', REPOE + 'world_areas.min.json');
const areaOut = {};
for (const a of Object.values(areas)) {
  if (!a.name || a.name.startsWith('[DNT')) continue;
  areaOut[a.id] = { n: a.name, a: a.act, l: a.area_level, t: a.is_town ? 1 : 0 };
}
fs.writeFileSync(path.join(OUT, 'areas.json'), JSON.stringify(areaOut));
console.log(`areas: ${Object.keys(areaOut).length}`);

// ------------------------------------------------------------------ uniques (names + art from RePoE, mods from the wiki)
const uniquesRepoe = await cached('uniques.json', REPOE + 'uniques.min.json');
const art = new Map(Object.values(uniquesRepoe).map((u) => [u.name, u.visual_identity?.dds_file]));
let wiki = [];
const wikiFile = path.join(CACHE, 'wiki-uniques.json');
if (fs.existsSync(wikiFile) && Date.now() - fs.statSync(wikiFile).mtimeMs < 24 * 3600e3) wiki = JSON.parse(fs.readFileSync(wikiFile, 'utf8'));
else {
  try {
    for (let offset = 0; offset < 3000; offset += 500) {
      const q = new URLSearchParams({
        action: 'cargoquery', format: 'json', tables: 'items', limit: '500', offset: String(offset),
        fields: 'items.name,items.base_item,items.class,items.required_level,items.implicit_stat_text,items.explicit_stat_text,items.flavour_text',
        where: 'items.rarity="Unique"',
      });
      process.stdout.write(`wiki uniques offset ${offset} … `);
      const r = await fetch('https://www.poe2wiki.net/w/api.php?' + q, { headers: UA });
      const j = await r.json();
      const rows = (j.cargoquery ?? []).map((x) => x.title);
      console.log(rows.length);
      wiki.push(...rows);
      if (rows.length < 500) break;
    }
    fs.writeFileSync(wikiFile, JSON.stringify(wiki));
  } catch (e) { console.warn('wiki unavailable, uniques will have no mods:', e.message); }
}
const wikiText = (s) => (s ?? '')
  .replace(/&lt;br&gt;|<br\s*\/?>/gi, '\n')
  .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
  .replace(/&lt;.*?&gt;|<[^>]+>/g, '')
  .replace(/&#0*(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .split('\n').map((x) => x.trim()).filter(Boolean);
const uniques = [];
const seen = new Set();
const decode = (x) => (x ?? '').replace(/&#0*(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
for (const w0 of wiki) {
  const w = { ...w0, name: decode(w0.name), 'base item': decode(w0['base item']) };
  if (!w.name || seen.has(w.name) || !art.has(w.name)) continue; // only uniques that exist in the current game files
  seen.add(w.name);
  const u = {
    name: w.name, base: w['base item'], cls: w.class, req: +w['required level'] || 0,
    implicit: wikiText(w['implicit stat text']), mods: wikiText(w['explicit stat text']), flavour: wikiText(w['flavour text']).join(' '),
  };
  const dds = art.get(w.name);
  if (dds) {
    u.icon = `icons/uniques/${slug(w.name)}.webp`;
    iconJobs.push({ url: REPOE + dds.replace(/\.dds$/i, '.webp'), file: path.join(ICONS, 'uniques', `${slug(w.name)}.webp`) });
  }
  uniques.push(u);
}
// New uniques the wiki hasn't documented yet: keep name, class and art so they still show up.
for (const u of Object.values(uniquesRepoe)) {
  if (!u.name || seen.has(u.name)) continue;
  seen.add(u.name);
  const x = { name: u.name, base: '', cls: u.item_class ?? '', req: 0, implicit: [], mods: [], flavour: '' };
  const dds = u.visual_identity?.dds_file;
  if (dds) {
    x.icon = `icons/uniques/${slug(u.name)}.webp`;
    iconJobs.push({ url: REPOE + dds.replace(/\.dds$/i, '.webp'), file: path.join(ICONS, 'uniques', `${slug(u.name)}.webp`) });
  }
  uniques.push(x);
}
uniques.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(OUT, 'uniques.json'), JSON.stringify(uniques));
console.log(`uniques: ${uniques.length}`);

// ------------------------------------------------------------------ slot pictures (real base-item art)
const SLOT_BASES = {
  dagger: 'Glass Shank', trap: 'Clay Trap', quarterstaff: 'Wrapped Quarterstaff', bow: 'Crude Bow', quiver: 'Broadhead Quiver',
  focus: 'Twig Focus', buckler: 'Spiked Buckler', helmet: 'Felt Cap', body: 'Rough Coat', gloves: 'Linen Wraps', boots: 'Lizardscale Boots',
  belt: 'Rawhide Belt', ring: 'Iron Ring', amulet: 'Crimson Amulet', jewel: 'Emerald', flask: 'Lesser Life Flask', charm: 'Thawing Charm',
};
{
  const bases = Object.values(await cached('base_items.json', REPOE + 'base_items.json'));
  fs.mkdirSync(path.join(ICONS, 'slots'), { recursive: true });
  for (const [slot, name] of Object.entries(SLOT_BASES)) {
    const b = bases.find((x) => x.name === name && x.visual_identity?.dds_file)
      ?? (slot === 'body' ? bases.find((x) => x.item_class === 'Body Armour' && /DexInt/.test(x.visual_identity?.dds_file ?? '')) : undefined);
    if (!b) { console.log(`slot ${slot}: base "${name}" not found`); continue; }
    iconJobs.push({ url: REPOE + b.visual_identity.dds_file.replace(/\.dds$/i, '.webp'), file: path.join(ICONS, 'slots', `${slot}.webp`) });
  }
}

// ------------------------------------------------------------------ icons
if (!noIcons) {
  fs.mkdirSync(path.join(ICONS, 'gems'), { recursive: true });
  fs.mkdirSync(path.join(ICONS, 'uniques'), { recursive: true });
  let ok = 0, fail = 0;
  const todo = iconJobs.filter((j) => !fs.existsSync(j.file));
  for (let i = 0; i < todo.length; i += 12) {
    await Promise.all(todo.slice(i, i + 12).map(async (j) => {
      try {
        const r = await fetch(j.url, { headers: UA });
        if (!r.ok) throw new Error(r.status);
        fs.writeFileSync(j.file, Buffer.from(await r.arrayBuffer()));
        ok++;
      } catch { fail++; }
    }));
    process.stdout.write(`\ricons ${i + 12}/${todo.length}`);
  }
  console.log(`\nicons: ${ok} downloaded, ${fail} failed, ${iconJobs.length - todo.length} cached`);
}
for (const f of ['gems.json', 'uniques.json']) {
  const file = path.join(OUT, f);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const list = Array.isArray(data) ? data : Object.values(data);
  let dropped = 0;
  for (const x of list) if (x.icon && !fs.existsSync(path.join(ROOT, 'public', x.icon))) { delete x.icon; dropped++; }
  fs.writeFileSync(file, JSON.stringify(data));
  if (dropped) console.log(`${f}: ${dropped} icons missing, left out`);
}
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10) }));
