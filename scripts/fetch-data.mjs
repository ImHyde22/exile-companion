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

const unescapeHtml = (s) => s.replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');

// ------------------------------------------------------------------ wiki pictures: bosses, zones, ascendancy-granted skills
// The wiki names files predictably: "<Boss>.jpg", "<Zone> area screenshot.jpg", "<Skill> skill icon.png".
const WIKI_BOSSES = ['Beira of the Rotten Pack', 'The Crowbell', 'The King in the Mists', 'Candlemass, the Living Rite', 'Kabala, Constrictor Queen',
  'Tor Gul, the Defiler', 'Mighty Silverfist', 'Blackjaw, the Remnant', 'Ignagduk, the Bog Witch', 'Omniphobia, Fear Manifest', 'The Great White One',
  'Yama the White', 'The Prisoner', 'The Vermin Lord', 'Thrax, Cyclops of Trarthus', 'Heart of the Blight', 'Armando, the Showman', 'Oriana, the Fractured',
  'Count Geonor', 'Jamanra, the Abomination', 'Zalmarath, the Colossus'];
const WIKI_ZONES = ['Clearfell', 'Hunting Grounds', 'Freythorn', 'Ogham Farmlands', 'Ogham Manor', 'Keth', 'Valley of the Titans', 'Trial of the Sekhemas', 'Deshar',
  'The Spires of Deshar', 'Jungle Ruins', 'The Venom Crypts', "Jiquani's Machinarium", 'Trial of Chaos', 'The Azak Bog', 'Aggorat', "Journey's End",
  'Whakapanu Island', 'Eye of Hinekora', 'Halls of the Dead', 'Trial of the Ancestors', 'Abandoned Prison', 'The Cisterns', 'The Grand Arena',
  'Blighted Crypt', 'Den of Pleasure', "Oriana's Dream"];
const WIKI_SKILLS = ["Assassin's Mark", 'Into the Shadows', 'Scapegoat', 'Shrapnel Trap', 'Dart Traps', 'Release Toxins', 'Hollow Focus', 'Into the Breach',
  'Archon of Chayula', 'Herald of Chayula', 'Void Illusion'];
const pictures = {};
{
  const wanted = [
    ...WIKI_BOSSES.flatMap((n) => [[n, `File:${n}.jpg`, 'bosses'], [n, `File:${n}.png`, 'bosses']]),
    ...WIKI_ZONES.map((n) => [n, `File:${n} area screenshot.jpg`, 'zones']),
    ...WIKI_SKILLS.map((n) => [n, `File:${n} skill icon.png`, 'skills']),
  ];
  const picFile = path.join(CACHE, 'wiki-pictures.json');
  let info = {};
  if (fs.existsSync(picFile) && Date.now() - fs.statSync(picFile).mtimeMs < 7 * 24 * 3600e3) info = JSON.parse(fs.readFileSync(picFile, 'utf8'));
  else {
    for (let i = 0; i < wanted.length; i += 40) {
      const titles = wanted.slice(i, i + 40).map((w) => w[1]).join('|');
      const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '360', redirects: '1', titles });
      const r = await fetch('https://www.poe2wiki.net/w/api.php?' + q, { headers: UA });
      const j = await r.json();
      const norm = Object.fromEntries((j.query?.normalized ?? []).map((n) => [n.to, n.from]));
      for (const pg of Object.values(j.query?.pages ?? {})) {
        const ii = pg.imageinfo?.[0];
        if (ii) info[norm[pg.title] ?? pg.title] = ii.thumburl ?? ii.url;
      }
    }
    fs.writeFileSync(picFile, JSON.stringify(info));
  }
  for (const [name, file, dir] of wanted) {
    const url = info[file];
    if (!url || pictures[`${dir}:${name}`]) continue;
    const ext = (url.match(/\.(png|jpe?g|webp)(?:$|\?)/i)?.[1] ?? 'jpg').toLowerCase();
    const rel = `icons/${dir}/${slug(name)}.${ext}`;
    pictures[`${dir}:${name}`] = rel;
    fs.mkdirSync(path.join(ICONS, dir), { recursive: true });
    iconJobs.push({ url, file: path.join(ROOT, 'public', rel) });
  }
  // Gems with no art in the game export or on the wiki: take poe2db's picture (for ascendancy skills, the node that grants it).
  const DB_GEM_ART = { "Vorana's Siege": "Vorana's_Siege", 'Release Toxins': 'Release_Toxins', 'Shrapnel Trap': 'Shrapnel_Trap' };
  const artFile = path.join(CACHE, 'poe2db-gem-art.json');
  const art = fs.existsSync(artFile) ? JSON.parse(fs.readFileSync(artFile, 'utf8')) : {};
  for (const [gem, page] of Object.entries(DB_GEM_ART)) {
    if (pictures[`skills:${gem}`]) continue;
    if (!(gem in art)) {
      try {
        const html = await (await fetch('https://poe2db.tw/us/' + encodeURIComponent(page), { headers: { 'User-Agent': 'Mozilla/5.0' } })).text();
        const og = html.match(/og:image" content="([^"]+)/)?.[1];
        art[gem] = og ? (og.startsWith('http') ? og : 'https://cdn.poe2db.tw/image/' + og.replace(/\.png$/, '.webp')) : null;
      } catch { art[gem] = null; }
    }
    if (!art[gem]) continue;
    const rel = `icons/skills/${slug(gem)}.webp`;
    pictures[`skills:${gem}`] = rel;
    fs.mkdirSync(path.join(ICONS, 'skills'), { recursive: true });
    iconJobs.push({ url: art[gem], file: path.join(ROOT, 'public', rel) });
  }
  fs.writeFileSync(artFile, JSON.stringify(art));
  // Ascendancy-granted skills: each ascendancy page on poe2db shows the skill's icon right before "Grants Skill: X".
  // Keyed lower-case ("skills:into the shadows") because poe2db capitalises some names differently.
  const ASC_PAGES = ['Assassin', 'Infiltrator', 'Witchhunter', 'Acolyte_of_Chayula', 'Invoker', 'Martial_Artist'];
  const ascFile = path.join(CACHE, 'poe2db-granted-art.json');
  let granted = fs.existsSync(ascFile) && Date.now() - fs.statSync(ascFile).mtimeMs < 7 * 24 * 3600e3 ? JSON.parse(fs.readFileSync(ascFile, 'utf8')) : null;
  if (!granted) {
    granted = {};
    for (const pg of ASC_PAGES) {
      try {
        const html = await (await fetch('https://poe2db.tw/us/' + pg, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text();
        for (const m of html.matchAll(/Grants Skill:\s*(?:<[^>]+>\s*)*([^<]+)/g)) {
          const name = unescapeHtml(m[1]).trim().toLowerCase();
          const icons = [...html.slice(Math.max(0, m.index - 3000), m.index).matchAll(/src="([^"]+\/SkillIcons\/[^"/]+\.webp)"/g)];
          if (icons.length && !granted[name]) granted[name] = icons[icons.length - 1][1];
        }
      } catch {}
    }
    fs.writeFileSync(ascFile, JSON.stringify(granted));
  }
  for (const [name, url] of Object.entries(granted)) {
    const rel = `icons/skills/granted-${slug(name)}.webp`;
    pictures[`skills:${name}`] = rel;
    fs.mkdirSync(path.join(ICONS, 'skills'), { recursive: true });
    iconJobs.push({ url, file: path.join(ROOT, 'public', rel) });
  }
  console.log(`wiki pictures: ${Object.keys(pictures).length} of ${WIKI_BOSSES.length + WIKI_ZONES.length + WIKI_SKILLS.length}`);
}

// ------------------------------------------------------------------ passives: icon + exact effect text from the wiki
// Only the passives our builds name (any `name: '...'` in src/data/builds), so the file stays small.
const passives = {};
{
  const BUILDS = path.join(ROOT, 'src', 'data', 'builds');
  const names = new Set();
  // Build files plus the class file (every ascendancy node), so the Ascendancy tab gets icons too.
  for (const file of [...fs.readdirSync(BUILDS).map((f) => path.join(BUILDS, f)), path.join(ROOT, 'src', 'data', 'classes.ts')]) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/name: (?:'((?:[^'\\]|\\.)+)'|"([^"]+)")/g)) names.add((m[1] ?? m[2]).replace(/\\'/g, "'").replace(/\s*\(.*\)$/, ''));
  }
  const pFile = path.join(CACHE, 'wiki-passives.json');
  let rows = [];
  // Re-fetch when the cache is old OR a build names a passive the cache hasn't looked up yet.
  const cachedP = fs.existsSync(pFile) ? JSON.parse(fs.readFileSync(pFile, 'utf8')) : null;
  const fresh = cachedP?.names && Date.now() - fs.statSync(pFile).mtimeMs < 7 * 24 * 3600e3 && [...names].every((n) => cachedP.names.includes(n));
  if (fresh) rows = cachedP.rows;
  else {
    const list = [...names];
    for (let i = 0; i < list.length; i += 40) {
      const where = 'name IN (' + list.slice(i, i + 40).map((n) => `"${n.replace(/"/g, '')}"`).join(',') + ')';
      const q = new URLSearchParams({ action: 'cargoquery', format: 'json', tables: 'passive_skills', limit: '500',
        fields: 'name,stat_text,icon,is_notable,is_keystone,ascendancy_class', where });
      const j = await (await fetch('https://www.poe2wiki.net/w/api.php?' + q, { headers: UA })).json();
      rows.push(...(j.cargoquery ?? []).map((x) => x.title));
    }
    // Icon files -> URLs
    const files = [...new Set(rows.map((r) => r.icon).filter(Boolean))];
    const urls = {};
    for (let i = 0; i < files.length; i += 40) {
      const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url', redirects: '1', titles: files.slice(i, i + 40).join('|') });
      const j = await (await fetch('https://www.poe2wiki.net/w/api.php?' + q, { headers: UA })).json();
      const norm = Object.fromEntries((j.query?.normalized ?? []).map((n) => [n.to, n.from]));
      for (const pg of Object.values(j.query?.pages ?? {})) if (pg.imageinfo?.[0]) urls[norm[pg.title] ?? pg.title] = pg.imageinfo[0].url;
    }
    for (const r of rows) r.icon_url = urls[r.icon];
    fs.writeFileSync(pFile, JSON.stringify({ names: [...names], rows }));
  }
  const clean = (s) => (s ?? '').replace(/&lt;br\s*\/?&gt;|<br\s*\/?>/gi, '\n').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/&lt;[^&]*&gt;|<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").split('\n').map((x) => x.trim()).filter(Boolean);
  fs.mkdirSync(path.join(ICONS, 'passives'), { recursive: true });
  for (const r of rows) {
    r.name = r.name.replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
    if (passives[r.name] && passives[r.name].stats.length) continue; // first (usually the main tree) wins
    const rel = r.icon_url ? `icons/passives/${slug(r.icon.replace(/^File:/, '').replace(/\.\w+$/, ''))}.png` : undefined;
    if (rel) iconJobs.push({ url: r.icon_url, file: path.join(ROOT, 'public', rel) });
    passives[r.name] = { stats: clean(r['stat text']), icon: rel, kind: r['is keystone'] === '1' ? 'keystone' : r['is notable'] === '1' ? 'notable' : r['ascendancy class'] ? 'ascendancy' : 'small' };
  }
  // Newer passives (1.0) aren't on the wiki yet: fall back to poe2db's page (description + icon in its meta tags).
  const dbFile = path.join(CACHE, 'poe2db-passives.json');
  let db = fs.existsSync(dbFile) && Date.now() - fs.statSync(dbFile).mtimeMs < 7 * 24 * 3600e3 ? JSON.parse(fs.readFileSync(dbFile, 'utf8')) : {};
  const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  for (const n of names) {
    if (passives[n]?.icon || (n in db && (db[n] || passives[n])) || /^(Search|Attribute|Jewel|Weapon|Cost|Shadow start)/.test(n) || n.length > 40) continue;
    try {
      const r = await fetch('https://poe2db.tw/us/' + encodeURIComponent(n.replace(/ /g, '_')), { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const html = r.ok ? await r.text() : '';
      const desc = html.match(/og:description" content="([^"]*)/)?.[1];
      const img = html.match(/og:image" content="(Art\/2DArt\/SkillIcons\/passives\/[^"]+)\.png/)?.[1];
      db[n] = (desc || img) && /PassiveSkillsHash/.test(html) ? { desc: unescape(desc ?? ''), img } : null;
    } catch { db[n] = null; }
  }
  fs.writeFileSync(dbFile, JSON.stringify(db));
  for (const [n, x] of Object.entries(db)) {
    if (!x || passives[n]?.icon) continue;
    if (passives[n] && x.img) { // on the wiki but without art: borrow poe2db's icon
      const rel = `icons/passives/${slug(x.img.split('/').pop())}.webp`;
      iconJobs.push({ url: `https://cdn.poe2db.tw/image/${x.img}.webp`, file: path.join(ROOT, 'public', rel) });
      passives[n].icon = rel;
      continue;
    }
    if (passives[n]) continue;
    const rel = x.img ? `icons/passives/${slug(x.img.split('/').pop())}.webp` : undefined;
    if (rel) iconJobs.push({ url: `https://cdn.poe2db.tw/image/${x.img}.webp`, file: path.join(ROOT, 'public', rel) });
    passives[n] = { stats: x.desc.split(/\r?\n|\\n|(?=•)/).map((s) => s.trim()).filter(Boolean), icon: rel, kind: 'notable', source: 'poe2db' };
  }
  console.log(`passives: ${Object.keys(passives).length} of ${names.size} names matched (wiki + poe2db)`);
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
for (const [k, rel] of Object.entries(pictures)) if (!fs.existsSync(path.join(ROOT, 'public', rel))) delete pictures[k];
fs.writeFileSync(path.join(OUT, 'pictures.json'), JSON.stringify(pictures, null, 1));
for (const p of Object.values(passives)) if (p.icon && !fs.existsSync(path.join(ROOT, 'public', p.icon))) delete p.icon;
fs.writeFileSync(path.join(OUT, 'passives.json'), JSON.stringify(passives, null, 1));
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
