import { useState } from 'react';
import { useStore } from '../lib/store';
import type { GearSlot, WantedStat } from '../lib/types';
import { activeBuild, findGem, findUnique, uniqueCatalog } from '../data';
import { GemTooltip, Hover, UniqueTooltip } from '../components/Tooltip';

const PRIO = {
  3: { tag: 'MUST', cls: 'p3', title: 'Must have: skip items without it' },
  2: { tag: 'GOOD', cls: 'p2', title: 'Great to have' },
  1: { tag: 'BONUS', cls: 'p1', title: 'Nice extra' },
} as const;
const WHEN = {
  leveling: { label: 'Leveling', cls: 'good' },
  'early maps': { label: 'Early maps', cls: 'warn' },
  endgame: { label: 'Endgame', cls: 'gold' },
  any: { label: 'Any time', cls: '' },
} as const;
export const SLOT_NAME: Record<string, string> = {
  weapon: 'Weapon', offhand: 'Off-hand', helmet: 'Helmet', body: 'Body armour', gloves: 'Gloves', boots: 'Boots', belt: 'Belt', ring: 'Rings', amulet: 'Amulet', jewel: 'Jewels',
};

/** Real in-game base art for a slot; the weapon picture follows what the build actually wields. */
export function slotIcon(g: Pick<GearSlot, 'slot' | 'base'>) {
  const b = (g.base ?? '').toLowerCase();
  let f: string = g.slot;
  if (g.slot === 'weapon') f = /trap/.test(b) ? 'trap' : /dagger/.test(b) ? 'dagger' : /bow/.test(b) ? 'bow' : 'quarterstaff';
  if (g.slot === 'offhand') f = /quiver/.test(b) ? 'quiver' : /focus/.test(b) ? 'focus' : /buckler|shield/.test(b) ? 'buckler' : /dagger/.test(b) ? 'dagger' : 'quiver';
  return `icons/slots/${f}.webp`;
}

/** "Looks like "+85 to maximum Life". More life = …" → example line + explanation. */
function splitHint(h = '') {
  const quotes = [...h.matchAll(/"([^"]+)"/g)].map((q) => q[1]);
  if (!h.startsWith('Looks like') || !quotes.length) return { example: '', why: h };
  const why = h.replace(/^Looks like [^.]*?"[^"]+"[^.]*\.\s*/, '');
  return { example: quotes.join('  or  '), why };
}

export function StatRow({ x, compact = false }: { x: WantedStat; compact?: boolean }) {
  const { example, why } = splitHint(x.hint);
  const p = PRIO[x.weight];
  return (
    <Hover tip={<div className="tt"><div className="tt-body" style={{ textAlign: 'left', maxWidth: 320 }}>
      <div className="desc">{x.label}</div>
      {example && <div className="mod" style={{ marginTop: 4 }}>{example}</div>}
      {why && <div className="small dim sans" style={{ marginTop: 4 }}>{why}</div>}
    </div></div>}>
      <div className="stat-row">
        <span className={`prio-tag ${p.cls}`} title={p.title}>{p.tag}</span>
        <span className="stat-ico">{x.icon}</span>
        <span className="stat-txt">
          <span className="stat-name">{x.label}</span>
          {example && !compact && <span className="stat-ex">{example}</span>}
        </span>
      </div>
    </Hover>
  );
}

export function Gear() {
  const { s } = useStore();
  const [cq, setCq] = useState('');
  const [ccls, setCcls] = useState('');
  const build = activeBuild(s.classId, s.buildId[s.classId]);
  if (!build) return null;

  const order = ['leveling', 'early maps', 'endgame', 'any'] as const;
  const itemClasses = [...new Set(uniqueCatalog.map((u) => u.cls).filter(Boolean))].sort();
  const words = cq.toLowerCase().split(/\s+/).filter(Boolean);
  const catalog = uniqueCatalog
    .filter((u) => !ccls || u.cls === ccls)
    .filter((u) => {
      if (!words.length) return true;
      const hay = `${u.name} ${u.base} ${u.cls} ${u.implicit.join(' ')} ${u.mods.join(' ')}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });

  return (
    <div>
      <h1>Gear & uniques</h1>
      <div className="row small sans" style={{ gap: 10, marginBottom: 6 }}>
        <span className="chip gold">{build.name}</span>
        <span className="key-pill"><span className="prio-tag p3">MUST</span> skip items without it</span>
        <span className="key-pill"><span className="prio-tag p2">GOOD</span> great to have</span>
        <span className="key-pill"><span className="prio-tag p1">BONUS</span> nice extra</span>
      </div>
      <div className="callout">📋 <b>Ctrl+C</b> any item in game → the <b>Item Check</b> tab grades it for you. <span className="dim">Hover a stat to see why it matters.</span></div>

      <h2>Stats by slot</h2>
      <div className="masonry">
        {build.gear.map((g) => (
          <div key={g.slot} className="panel slot-card">
            <div className="slot-head">
              <img className="slot-ico" src={slotIcon(g)} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
              <div>
                <h3>{SLOT_NAME[g.slot] ?? g.slot}</h3>
                {g.base && <div className="faint small sans">{g.base}</div>}
              </div>
            </div>
            {[...g.stats].sort((a, b) => b.weight - a.weight).map((x) => <StatRow key={x.label} x={x} />)}
            {g.note && <div className="slot-note">💡 {g.note}</div>}
          </div>
        ))}
      </div>

      <h2>Uniques for this build</h2>
      <p className="small dim sans">Grouped by when you'll use them. Gold lines on a card are the rolls that matter for your build.</p>
      {order.map((w) => {
        const list = build.uniques.filter((u) => u.when === w);
        if (!list.length) return null;
        return (
          <div key={w}>
            <h3 className="when-h"><span className={`chip ${WHEN[w].cls}`}>{WHEN[w].label}</span></h3>
            <div className="masonry">
              {list.map((u) => {
                const gem = /support gem/i.test(u.slot) ? findGem(u.name) : undefined;
                if (gem) return <div key={u.name}><GemTooltip gem={{ ...gem, tip: `${u.why} (Rare lineage support gem, not gear.)` }} /></div>;
                const info = findUnique(u.name);
                return <UniqueTooltip key={u.name} compact u={info ? { ...info, ...u, item: info.item } : u} />;
              })}
            </div>
          </div>
        );
      })}

      <h2>All uniques ({uniqueCatalog.length})</h2>
      <p className="small dim sans">Every unique in the game files. Search by name or effect, e.g. "movement speed", "spirit", "trap", "quarterstaff".</p>
      <div className="row">
        <input className="search" style={{ flex: 1, minWidth: 220 }} placeholder="Search all uniques…" value={cq} onChange={(e) => setCq(e.target.value)} />
        <select className="field" value={ccls} onChange={(e) => setCcls(e.target.value)}>
          <option value="">Any slot</option>
          {itemClasses.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="faint small sans">{catalog.length} found</span>
      </div>
      <div className="masonry" style={{ marginTop: 12 }}>
        {catalog.slice(0, 60).map((u) => <UniqueTooltip key={u.name} compact item={u} u={findUnique(u.name)} />)}
      </div>
      {catalog.length > 60 && <p className="small dim sans">Showing 60 of {catalog.length}. Narrow the search to see more.</p>}
    </div>
  );
}
