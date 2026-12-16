import { useMemo, useState } from 'react';
import { useLevel, useMine, useStore } from '../lib/store';
import { activeBuild, gems } from '../data';
import { GemIcon, GemTooltip, Hover } from '../components/Tooltip';
import type { Gem } from '../lib/types';

// Modeled on the in-game uncut gem window: pick the gem type, then a weapon category, then browse by tier.
type Kind = 'skill' | 'spirit' | 'support' | 'granted';
const KINDS: { id: Kind; label: string; ico: string; about: string }[] = [
  { id: 'skill', label: 'Skill Gems', ico: '🔷', about: 'Cut from an Uncut Skill Gem' },
  { id: 'spirit', label: 'Spirit Gems', ico: '✨', about: 'Cut from an Uncut Spirit Gem' },
  { id: 'support', label: 'Support Gems', ico: '🔗', about: 'Cut from an Uncut Support Gem' },
  { id: 'granted', label: 'Granted', ico: '🏛️', about: 'Come from your ascendancy or weapon, not from uncut gems' },
];
const CATEGORY_ORDER = ['Bow', 'Crossbow', 'Dagger & Trap', 'Mace', 'Quarterstaff', 'Spear', 'Sword', 'Axe', 'Flail', 'Elemental', 'Occult', 'Primal', 'General'];
const CATEGORY_ICON: Record<string, string> = {
  Bow: 'icons/slots/bow.webp', 'Dagger & Trap': 'icons/slots/dagger.webp', Quarterstaff: 'icons/slots/quarterstaff.webp',
};
const CATEGORY_EMOJI: Record<string, string> = {
  Crossbow: '🏹', Mace: '🔨', Spear: '🔱', Sword: '⚔️', Axe: '🪓', Flail: '⛓️', Elemental: '🔥', Occult: '💀', Primal: '🌿', General: '◆', Bow: '🏹', 'Dagger & Trap': '🗡️', Quarterstaff: '🥢',
};
const TIER_LEVEL: Record<number, number> = { 1: 1, 2: 3, 3: 6, 4: 10, 5: 14, 6: 18, 7: 22, 8: 26, 9: 31, 10: 36, 11: 41, 12: 46, 13: 52, 14: 58, 15: 64, 16: 66 };

const kindOf = (g: Gem): Kind => (!g.tier && !g.lineage ? 'granted' : g.kind === 'meta' ? 'skill' : g.kind === 'support' ? 'support' : g.kind === 'spirit' ? 'spirit' : 'skill');
const catsOf = (g: Gem) => (g.groups?.length ? g.groups : ['General']);

export function Skills() {
  const { s } = useStore();
  const level = useLevel();
  const { owned } = useMine();
  const build = activeBuild(s.classId, s.buildId[s.classId]);

  const inBuild = useMemo(() => {
    const set = new Set<string>();
    if (!build) return set;
    for (const st of build.leveling) for (const su of st.setups) { set.add(su.skill); su.supports.forEach((x) => set.add(x)); }
    for (const su of build.endgame) { set.add(su.skill); su.supports.forEach((x) => set.add(x)); }
    return set;
  }, [build]);

  // Start on the category your build's skills come from.
  const buildCat = useMemo(() => {
    const c = new Map<string, number>();
    gems.filter((g) => inBuild.has(g.name) && g.kind === 'skill').forEach((g) => catsOf(g).forEach((x) => c.set(x, (c.get(x) ?? 0) + 1)));
    return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Dagger & Trap';
  }, [inBuild]);

  const [kind, setKind] = useState<Kind>('skill');
  const [cat, setCat] = useState<string>(buildCat);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string>('');

  const ofKind = gems.filter((g) => kindOf(g) === kind);
  const cats = CATEGORY_ORDER.filter((c) => ofKind.some((g) => catsOf(g).includes(c)));
  const activeCat = kind === 'granted' ? '' : cats.includes(cat) ? cat : cats[0];
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = (words.length ? gems : ofKind.filter((g) => !activeCat || catsOf(g).includes(activeCat)))
    .filter((g) => {
      if (!words.length) return true;
      const hay = `${g.name} ${g.tags.join(' ')} ${g.description} ${(g.stats ?? []).join(' ')}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });

  // Group by tier like the gem window does (granted skills have no tier).
  const byTier = new Map<number, Gem[]>();
  for (const g of list) {
    const t = g.tier || 0;
    byTier.set(t, [...(byTier.get(t) ?? []), g]);
  }
  const tiers = [...byTier.keys()].sort((a, b) => a - b);
  const selected = gems.find((g) => g.name === sel);

  return (
    <div>
      <h1>Skill gems</h1>
      <div className="gw-kinds">
        {KINDS.map((k) => (
          <button key={k.id} className={kind === k.id && !words.length ? 'active' : ''} onClick={() => { setKind(k.id); setQ(''); }} title={k.about}>
            <span>{k.ico}</span>{k.label}
          </button>
        ))}
        <input className="search gw-search" placeholder="Search every gem… e.g. 'cold', 'trap', 'shade'" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className={`gw ${selected ? 'has-sel' : ''}`}>
        {kind !== 'granted' && !words.length && (
          <div className="gw-cats">
            {cats.map((c) => (
              <button key={c} className={c === activeCat ? 'active' : ''} onClick={() => setCat(c)}>
                {CATEGORY_ICON[c] ? <img src={CATEGORY_ICON[c]} alt="" /> : <span className="gw-emoji">{CATEGORY_EMOJI[c] ?? '◆'}</span>}
                <span>{c}</span>
                {c === buildCat && <span className="gw-star" title="Your build's skills are here">★</span>}
              </button>
            ))}
          </div>
        )}

        <div className="gw-main">
          {words.length > 0 && <div className="small dim sans" style={{ marginBottom: 6 }}>{list.length} gems match "{q}"</div>}
          {tiers.map((t) => (
            <div key={t} className="gw-tier">
              <div className="gw-tier-h">
                {t ? <>Tier {t}<span>{kind === 'support' && !words.length ? 'support tier' : `level ${TIER_LEVEL[t] ?? '?'}`}</span></> : <>No tier<span>granted or lineage</span></>}
                {t > 0 && kind !== 'support' && (TIER_LEVEL[t] ?? 0) > level && <span className="gw-lock">🔒 above your level</span>}
              </div>
              <div className="gw-grid">
                {byTier.get(t)!.sort((a, b) => a.name.localeCompare(b.name)).map((g) => {
                  const locked = g.kind !== 'support' && g.level > level;
                  return (
                    <Hover key={g.name} tip={<GemTooltip gem={g} />}>
                      <button
                        className={`gw-gem ${sel === g.name ? 'sel' : ''} ${locked ? 'locked' : ''} ${inBuild.has(g.name) ? 'build' : ''} ${owned.has(g.name) || [...owned].some((k) => k.endsWith(` › ${g.name}`)) ? 'have' : ''}`}
                        onClick={() => setSel(sel === g.name ? '' : g.name)}
                      >
                        <GemIcon gem={g} cls="gw-ico" />
                        <span className="gw-name">{g.name}</span>
                      </button>
                    </Hover>
                  );
                })}
              </div>
            </div>
          ))}
          {!list.length && <p className="empty">Nothing matches. Try fewer words.</p>}
          <div className="gw-key small sans faint">
            <span><i className="k build" /> in your build</span>
            <span><i className="k have" /> you have it</span>
            <span><i className="k locked" /> above your level ({level})</span>
            <span>Click a gem to pin its details.</span>
          </div>
        </div>

        {selected && (
          <div className="gw-detail">
            <button className="btn sm ghost" onClick={() => setSel('')} style={{ float: 'right' }}>✕</button>
            <GemTooltip gem={selected} />
          </div>
        )}
      </div>
    </div>
  );
}
