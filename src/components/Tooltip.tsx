import { useState, type ReactNode, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Gem, UniqueItem } from '../lib/types';
import { findGem, findUnique, type UniqueInfo } from '../data';
import { useMine, useStore } from '../lib/store';
import type { ParsedItem } from '../lib/item';

/** Hover wrapper that shows a tooltip next to the cursor, like hovering an item in game. */
export function Hover({ tip, children }: { tip: ReactNode; children: ReactNode }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [adj, setAdj] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!pos || !ref.current) { setAdj(null); return; }
    const r = ref.current.getBoundingClientRect();
    let x = pos.x + 16, y = pos.y + 14;
    if (x + r.width > window.innerWidth - 8) x = pos.x - r.width - 12;
    if (y + r.height > window.innerHeight - 8) y = Math.max(8, window.innerHeight - r.height - 8);
    setAdj({ x, y });
  }, [pos]);
  return (
    <span
      onMouseMove={(e) => setPos({ x: e.clientX, y: e.clientY })}
      onMouseLeave={() => setPos(null)}
    >
      {children}
      {pos &&
        createPortal(
          <div ref={ref} className="float-tt" style={{ left: (adj ?? pos).x, top: (adj ?? pos).y, visibility: adj ? 'visible' : 'hidden' }}>
            {tip}
          </div>,
          document.body,
        )}
    </span>
  );
}

const KIND_LABEL: Record<Gem['kind'], string> = { skill: 'Skill Gem', support: 'Support Gem', spirit: 'Spirit Gem', meta: 'Meta Gem' };

export function GemTooltip({ gem }: { gem: Gem }) {
  return (
    <div className="tt gem">
      <div className="tt-head">{gem.name}</div>
      <div className="tt-body">
        {gem.icon && <img className="tt-icon" src={gem.icon} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
        <div className="sec">
          <div className="tags">{gem.tags.filter((t) => t !== 'Support').join(', ')}</div>
          <div className="prop">{KIND_LABEL[gem.kind]}{gem.weapon ? <> · Requires <b>{gem.weapon}</b></> : null}</div>
          {gem.kind === 'support'
            ? gem.tier ? <div className="prop">Support tier <b>{gem.tier}</b></div> : null
            : gem.tier || gem.lineage
              ? <div className="prop">Available at level <b>{gem.level}</b>{gem.tier ? <> (gem tier {gem.tier})</> : null}</div>
              : <div className="prop">Granted skill (from your ascendancy or weapon)</div>}
          {gem.lineage && <div className="prop" style={{ color: 'var(--c-unique)' }}>Lineage support (rare drop)</div>}
          {gem.cost && <div className="prop">{gem.cost}</div>}
        </div>
        <div className="sec desc">{gem.description}</div>
        {gem.stats?.length ? (
          <div className="sec">{gem.stats.map((s, i) => <div key={i} className="mod">{s}</div>)}</div>
        ) : null}
        {gem.tip && <div className="sec tip">💡 {gem.tip}</div>}
      </div>
    </div>
  );
}

/** A gem shown the way you'd spot it in game: its real icon, then its name. Hover for the full in-game tooltip.
 *  The icon's thin border is the attribute colour (red Str, green Dex, blue Int).
 *  track: click the gem to mark "I have this"; owned gems turn green.
 *  owner: for a support, the skill it is socketed in. Each skill needs its own copy, so a tick only counts for that skill. */
export function GemName({ name, size = 'md', track = false, owner }: { name: string; size?: 'lg' | 'md' | 'sm'; socket?: boolean; track?: boolean; owner?: string }) {
  const gem = findGem(name);
  const { owned } = useMine();
  const { d } = useStore();
  const label = gem?.name ?? name;
  const key = owner ? ownKey(owner, label) : label;
  const have = track && owned.has(key);
  const body = (
    <span
      className={`gemref ${size} ${gem?.kind ?? ''} ${gem ? '' : 'unknown'} ${track ? 'track' : ''} ${have ? 'have' : ''}`}
      onClick={track ? (e) => { e.stopPropagation(); d({ type: 'own', gem: key, on: !have }); } : undefined}
      title={track ? (have ? 'You have this (click to undo)' : owner ? `Click once ${label} is socketed in ${owner}` : 'Click once you have this gem') : undefined}
    >
      <GemIcon gem={gem} />
      <span className="gem-name">{label}</span>
      {have && <span className="have-tick">✓</span>}
    </span>
  );
  return gem ? <Hover tip={<GemTooltip gem={gem} />}>{body}</Hover> : body;
}

/** Key for "this support is socketed in this skill". */
export const ownKey = (skill: string, support: string) => `${skill} › ${support}`;

/** The gem's art, or a placeholder when the game files and wiki have none (some ascendancy skills). */
export function GemIcon({ gem, cls = '' }: { gem?: Gem; cls?: string }) {
  if (gem?.icon) return <img className={`gem-ico ${gem.color} ${cls}`} src={gem.icon} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />;
  return <span className={`gem-ico ${gem?.color ?? ''} none ${cls}`} title="No art published for this skill yet">{gem ? '✦' : '?'}</span>;
}

/** Tooltip for a unique: real mods from the game data plus the companion's note on why you'd want it.
 *  compact: picture on the left instead of above, so cards in a list take less room.
 *  The "Look for" section lists the rolls that matter for your build; matching mod lines glow. */
export function UniqueTooltip({ u, item, compact = false, badge }: { u?: UniqueInfo; item?: UniqueItem; compact?: boolean; badge?: ReactNode }) {
  const it = item ?? u?.item;
  const name = it?.name ?? u?.name ?? '';
  const look = u?.look ?? [];
  const hot = (m: string) => look.some((l) => keywords(l).every((k) => m.toLowerCase().includes(k)));
  return (
    <div className={`tt unique ${compact ? 'compact' : ''}`}>
      <div className="tt-head">{name}<small>{it?.base || u?.slot || it?.cls}</small>{badge && <span className="tt-badge">{badge}</span>}</div>
      <div className="tt-body">
        {it?.icon && <img className={`tt-icon ${compact ? 'side' : 'big'}`} src={it.icon} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
        {it && (it.cls || it.req > 0) && (
          <div className="sec">
            {it.cls && <div className="prop">{it.cls}</div>}
            {it.req > 0 && <div className="prop">Requires Level <b>{it.req}</b></div>}
          </div>
        )}
        {it?.implicit.length ? <div className="sec">{it.implicit.map((m, i) => <div key={i} className={`mod ${hot(m) ? 'hot' : ''}`}>{m}</div>)}</div> : null}
        {it?.mods.length ? (
          <div className="sec">{it.mods.map((m, i) => <div key={i} className={`mod ${hot(m) ? 'hot' : ''}`}>{m}</div>)}</div>
        ) : (
          <div className="sec faint small">Mods not documented yet (new in 1.0).</div>
        )}
        {it?.flavour && !compact && <div className="sec flav">{it.flavour}</div>}
        {look.length > 0 && (
          <div className="sec look">
            <div className="look-h">🔍 Look for</div>
            {look.map((l) => <div key={l}>{l}</div>)}
          </div>
        )}
        {u?.why && <div className="sec tip">💡 {u.why}</div>}
      </div>
    </div>
  );
}

/** Words from a "look for" line used to find the matching mod line (ignores filler words and numbers). */
function keywords(s: string) {
  const skip = new Set(['highest', 'high', 'roll', 'rolls', 'the', 'a', 'an', 'of', 'to', 'on', 'with', 'and', 'or', 'as', 'much', 'max', 'best', 'increased', 'more', 'line', 'flat', 'levels', 'up']);
  return s.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !skip.has(w)).slice(0, 3);
}

export function UniqueName({ name }: { name: string }) {
  const u = findUnique(name);
  if (!u) return <span style={{ color: 'var(--c-unique)' }}>{name}</span>;
  return (
    <Hover tip={<UniqueTooltip u={u} />}>
      <span className="gem-name" style={{ color: 'var(--c-unique)' }}>{u.name}</span>
    </Hover>
  );
}

export function ItemTooltip({ item, highlight }: { item: ParsedItem; highlight?: Set<string> }) {
  const r = item.rarity.toLowerCase();
  const cls = r === 'unique' ? 'unique' : r === 'rare' ? 'rare' : r === 'magic' ? 'magic' : '';
  const implicit = item.mods.filter((m) => m.source === 'implicit' || m.source === 'enchant' || m.source === 'rune');
  const explicit = item.mods.filter((m) => !implicit.includes(m));
  return (
    <div className={`tt ${cls}`}>
      <div className="tt-head">
        {item.name}
        {item.base !== item.name && <small>{item.base}</small>}
      </div>
      <div className="tt-body">
        <div className="sec">
          <div className="prop">{item.itemClass}</div>
          {item.props.map((p, i) => <div key={i} className="prop">{p}</div>)}
          {item.itemLevel && <div className="prop">Item Level: <b>{item.itemLevel}</b></div>}
          {item.requires && <div className="prop">Requires {item.requires}</div>}
        </div>
        {implicit.length > 0 && (
          <div className="sec">{implicit.map((m, i) => <div key={i} className="mod implicit">{m.text}</div>)}</div>
        )}
        {explicit.length > 0 && (
          <div className="sec">
            {explicit.map((m, i) => (
              <div key={i} className="mod" style={highlight?.has(m.text) ? { color: '#9be89b', textShadow: '0 0 6px rgba(120,220,120,.35)' } : undefined}>
                {m.text}
                {m.tier && <span className="faint small"> ({m.tier})</span>}
              </div>
            ))}
          </div>
        )}
        {item.corrupted && <div className="sec corrupt">Corrupted</div>}
        {item.unidentified && <div className="sec corrupt">Unidentified</div>}
      </div>
    </div>
  );
}
