// Checks that every gem and unique named in the build files exists in the generated game data.
import fs from 'node:fs';
const gems = new Set(JSON.parse(fs.readFileSync('src/data/generated/gems.json', 'utf8')).map((g) => g.name));
for (const m of fs.readFileSync('src/data/gems.ts', 'utf8').matchAll(/\{ name: (?:'([^']+)'|"([^"]+)"), (?:icon: '[^']*', )?kind:/g)) gems.add(m[1] ?? m[2]);
const uniques = new Set(JSON.parse(fs.readFileSync('src/data/generated/uniques.json', 'utf8')).map((u) => u.name));
const STR = /'((?:[^'\\]|\\.)*)'|"([^"]*)"/g;
const val = (m) => (m[1] ?? m[2]).replace(/\\'/g, "'");
let bad = 0;
for (const f of ['src/data/builds/shadow.ts', 'src/data/builds/monk.ts']) {
  const src = fs.readFileSync(f, 'utf8');
  const names = new Set();
  for (const m of src.matchAll(/skill: ('(?:[^'\\]|\\.)*'|"[^"]*")/g)) for (const x of m[1].matchAll(STR)) names.add(val(x));
  for (const m of src.matchAll(/supports: \[([^\]]*)\]/g)) for (const x of m[1].matchAll(STR)) names.add(val(x));
  for (const n of names) if (!gems.has(n)) { console.log(`${f}: gem not found: ${n}`); bad++; }
  for (const m of src.matchAll(/\{ name: ('(?:[^'\\]|\\.)*'|"[^"]*"), slot: '([^']*)'/g)) {
    const n = val([...m[1].matchAll(STR)][0]);
    if (!uniques.has(n) && !/support|^\?|augment/i.test(m[2])) { console.log(`${f}: unique not found: ${n}`); bad++; }
  }
}
console.log(bad ? `${bad} problems` : 'all names found');
