import { useMemo, useState } from 'react';
import { useLevel, useStore } from '../lib/store';
import { activeBuild, classes, gems } from '../data';
import { GemTooltip } from '../components/Tooltip';
import type { GemKind } from '../lib/types';

const KIND_ORDER: Record<GemKind, number> = { skill: 0, spirit: 1, meta: 2, support: 3 };

export function Skills() {
  const { s } = useStore();
  const level = useLevel();
  const cls = classes.find((c) => c.id === s.classId)!;
  const build = activeBuild(s.classId, s.buildId[s.classId]);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<GemKind | 'all'>('all');
  const [scope, setScope] = useState<'class' | 'build' | 'all'>('class');
  const [onlyUsable, setOnlyUsable] = useState(false);
  const [tag, setTag] = useState('');

  const inBuild = useMemo(() => {
    const set = new Set<string>();
    if (!build) return set;
    for (const st of build.leveling) for (const su of st.setups) { set.add(su.skill); su.supports.forEach((x) => set.add(x)); }
    for (const su of build.endgame) { set.add(su.skill); su.supports.forEach((x) => set.add(x)); }
    return set;
  }, [build]);

  const tags = useMemo(() => {
    const c = new Map<string, number>();
    gems.forEach((g) => g.tags.forEach((t) => c.set(t, (c.get(t) ?? 0) + 1)));
    return [...c.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 22);
  }, []);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = gems
    .filter((g) => (scope === 'all' ? true : scope === 'build' ? inBuild.has(g.name) : g.classes.includes(s.classId)))
    .filter((g) => kind === 'all' || g.kind === kind)
    .filter((g) => !onlyUsable || g.kind === 'support' || g.level <= level)
    .filter((g) => !tag || g.tags.includes(tag))
    .filter((g) => {
      if (!words.length) return true;
      const hay = `${g.name} ${g.tags.join(' ')} ${g.description} ${(g.stats ?? []).join(' ')} ${g.tip ?? ''}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.level - b.level || (a.tier ?? 0) - (b.tier ?? 0) || a.name.localeCompare(b.name));

  return (
    <div>
      <h1>Skill gems</h1>
      <p className="dim">Every gem a {cls.name} uses, as the in-game tooltip, straight from the game files. Gems with a 💡 have a note on when to use them.</p>
      <div className="row" style={{ marginTop: 10 }}>
        <input className="search" style={{ flex: 1, minWidth: 240 }} autoFocus placeholder="Search name, tag or effect… e.g. 'cold', 'trap', 'combo', 'mark'" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <select className="field" value={scope} onChange={(e) => setScope(e.target.value as any)}>
          <option value="class">{cls.name} gems</option>
          <option value="build">Used in my build</option>
          <option value="all">All gems ({gems.length})</option>
        </select>
        <select className="field" value={kind} onChange={(e) => setKind(e.target.value as any)}>
          <option value="all">All kinds</option>
          <option value="skill">Skills</option>
          <option value="support">Supports</option>
          <option value="spirit">Spirit (buffs, auras)</option>
          <option value="meta">Meta</option>
        </select>
        <label className="small sans dim row" style={{ gap: 5 }}>
          <input type="checkbox" checked={onlyUsable} onChange={(e) => setOnlyUsable(e.target.checked)} /> usable at my level ({level})
        </label>
        <span className="faint small sans" style={{ marginLeft: 'auto' }}>{list.length} gems</span>
      </div>
      <div className="row" style={{ marginTop: 8, gap: 5 }}>
        {tags.map((t) => (
          <button key={t} className={`chip ${tag === t ? 'gold' : ''}`} style={{ cursor: 'pointer' }} onClick={() => setTag(tag === t ? '' : t)}>{t}</button>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', marginTop: 14, alignItems: 'start' }}>
        {list.map((g) => (
          <div key={g.name} style={{ position: 'relative' }}>
            <GemTooltip gem={g} />
            <div style={{ position: 'absolute', top: 6, right: 8, display: 'flex', gap: 4 }}>
              {inBuild.has(g.name) && <span className="chip gold" title="Used in your selected build">build</span>}
              {g.kind !== 'support' && g.level > level && <span className="chip warn" title="You can't use this yet">lv {g.level}</span>}
            </div>
          </div>
        ))}
      </div>
      {!list.length && <p className="empty">Nothing matches. Try fewer words, or switch the filter to "All gems".</p>}
    </div>
  );
}
