import { useState } from 'react';
import { useLevel, useMine, useStore } from '../lib/store';
import type { Build } from '../lib/types';
import passiveData from '../data/generated/passives.json';

const PASSIVES = passiveData as Record<string, { stats: string[]; icon?: string; kind: string }>;
/** Passive data by name; "(…)" notes after a name are ignored. */
export const passiveInfo = (name: string) => PASSIVES[name] ?? PASSIVES[name.replace(/\s*\(.*\)$/, '')];

/** The node's in-game icon, framed by type; a symbol when there is no art (search hints, small nodes). */
export function PassiveIcon({ name, kind }: { name: string; kind: string }) {
  const icon = passiveInfo(name)?.icon;
  if (icon) return <img className={`p-ico ${kind}`} src={icon} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />;
  return <span className={`p-ico none ${kind}`}>{/^Search the tree/i.test(name) ? '🔍' : kind === 'keystone' ? '◆' : kind === 'ascendancy' ? '✦' : '●'}</span>;
}
import { AscBadge, ascColor } from '../components/Asc';
import { activeBuild, buildsFor, classes } from '../data';
import { GemLegend, Setup, Stars } from '../components/Setup';
import { GemName } from '../components/Tooltip';
import { bridge } from '../lib/bridge';

type Sub = 'overview' | 'leveling' | 'endgame' | 'tree' | 'ascendancy';

export function BuildView() {
  const { s, d } = useStore();
  const level = useLevel();
  const cls = classes.find((c) => c.id === s.classId)!;
  const list = buildsFor(s.classId);
  const build = activeBuild(s.classId, s.buildId[s.classId]);
  const [sub, setSub] = useState<Sub>('overview');
  if (!build) return <p className="empty">No builds yet for {cls.name}.</p>;

  const pick = (id: string) => d({ type: 'set', patch: { buildId: { ...s.buildId, [s.classId]: id } } });

  return (
    <div>
      <h1>{cls.name} builds</h1>
      <p className="lead">{cls.identity}</p>

      <div className="grid g3" style={{ marginTop: 12 }}>
        {list.map((b) => (
          <button
            key={b.id}
            className={`panel build-card ${b.id === build.id ? 'sel' : ''}`}
            onClick={() => pick(b.id)}
            style={{ ['--asc' as any]: ascColor(b.ascendancy) }}
          >
            <AscBadge name={b.ascendancy} />
            <div className="row between" style={{ marginTop: 6 }}><h3>{b.name}</h3>{b.id === build.id && <span className="chip gold">selected</span>}</div>
            <p className="small" style={{ margin: '6px 0' }}>{b.tagline}</p>
            <div className="row small sans"><span>Difficulty <Stars n={b.difficulty} /></span><span className="chip">{b.budget}</span></div>
          </button>
        ))}
      </div>

      <div className="tabs">
        {(['overview', 'leveling', 'endgame', 'tree', 'ascendancy'] as Sub[]).map((t) => (
          <button key={t} className={sub === t ? 'active' : ''} onClick={() => setSub(t)}>
            {{ overview: 'Overview', leveling: 'Leveling gems', endgame: 'Endgame setup', tree: 'Passive tree', ascendancy: 'Ascendancy' }[t]}
          </button>
        ))}
      </div>

      {sub === 'overview' && (
        <div>
          <div className="panel framed">
            <h3>What this build does</h3>
            <p className="lead">{build.summary}</p>
            <div className="small dim sans" style={{ marginTop: 6 }}>✔ {build.proof}</div>
          </div>
          <div className="grid g2" style={{ marginTop: 12 }}>
            <div className="panel">
              <h3>How it works</h3>
              <ol style={{ paddingLeft: 20, margin: 0 }}>{build.howItWorks.map((x, i) => <li key={i} style={{ margin: '4px 0' }}>{x}</li>)}</ol>
            </div>
            <div className="panel">
              <h3>How it plays</h3>
              <p>{build.playstyle}</p>
              <div className="grid g2" style={{ marginTop: 8 }}>
                <div><div className="good-t small sans">Strengths</div><ul className="bul small">{build.strengths.map((x) => <li key={x}>{x}</li>)}</ul></div>
                <div><div className="bad-t small sans">Weaknesses</div><ul className="bul small">{build.weaknesses.map((x) => <li key={x}>{x}</li>)}</ul></div>
              </div>
            </div>
            <div className="panel">
              <h3>Staying alive</h3>
              <ul className="bul small">{build.defences.map((x) => <li key={x}>{x}</li>)}</ul>
              <h3 style={{ marginTop: 10 }}>Flasks & charms</h3>
              <ul className="bul small">{build.flasks.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div className="panel">
              <h3>Common mistakes</h3>
              <ul className="bul small">{build.mistakes.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          </div>
          <h2>Sources</h2>
          <div className="row">
            {build.sources.map((src) => (
              <button key={src.url} className="btn sm ghost" onClick={() => bridge.openExternal(src.url)}>{src.label} ↗</button>
            ))}
          </div>
        </div>
      )}

      {sub === 'leveling' && (
        <div>
          <p className="dim small sans">Your level is {level}. The green marker on the left is where you are now; gold markers are steps you've passed. Each step shows what to add or change: skills from earlier steps stay unless it says to remove them. Right Now shows the full set.</p>
          <GemLegend track />
          <div className="timeline" style={{ marginTop: 10 }}>
            {build.leveling.map((st, i) => {
              const nextLv = build.leveling[i + 1]?.level ?? 999;
              const state = level >= nextLv ? 'done' : level >= st.level ? 'now' : 'later';
              return (
                <div key={i} className={`tl-step ${state}`}>
                  <div className="lv">LEVEL {st.level}{state === 'now' ? ' · YOU ARE HERE' : ''}</div>
                  <h3>{st.title}</h3>
                  {st.drop?.length ? <div className="drop-line">✂ Remove: {st.drop.map((x) => <GemName key={x} name={x} size="sm" />)}</div> : null}
                  <div className="grid g2">{st.setups.map((su, j) => <Setup key={j} setup={su} track />)}</div>
                  {st.notes?.length ? <ul className="bul small">{st.notes.map((n, j) => <li key={j}>{n}</li>)}</ul> : null}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sub === 'endgame' && (
        <div>
          <p className="dim small sans">The finished setup for maps. Get here gradually: the leveling tab shows the path.</p>
          <GemLegend />
          <div className="grid g2" style={{ marginTop: 8 }}>{build.endgame.map((su, i) => <Setup key={i} setup={su} track />)}</div>
        </div>
      )}

      {sub === 'tree' && (
        <div>
          <p className="dim small sans">Take these in order. Travel points between them are fine; don't take random small nodes for damage you won't use.</p>
          <PassiveList build={build} />
        </div>
      )}

      {sub === 'ascendancy' && (
        <div>
          <h3>{build.ascendancy}: pick in this order</h3>
          <div className="passive-list" style={{ marginTop: 8 }}>
            {build.ascendancyOrder.map((a, i) => {
              const d = passiveInfo(a.name);
              return (
                <div key={i} className="passive ascendancy">
                  <PassiveIcon name={a.name} kind="ascendancy" />
                  <span>
                    <span className="p-name">{i + 1}. {a.name}</span>
                    <span className="faint small sans"> · {a.lab}</span>
                    {d?.stats.length ? <div className="p-stats">{d.stats.map((x) => <div key={x}>{x}</div>)}</div> : null}
                    <div className="p-why">💡 {a.effect}</div>
                  </span>
                </div>
              );
            })}
          </div>
          <h2>All {cls.name} ascendancies</h2>
          <div className="grid g2">
            {cls.ascendancies.map((a) => (
              <div key={a.name} className="panel">
                <div className="row between"><h3>{a.name}</h3><span className={`chip ${a.beginner === 'great' ? 'good' : a.beginner === 'ok' ? 'warn' : 'bad'}`}>{a.beginner === 'great' ? 'beginner friendly' : a.beginner === 'ok' ? 'fine for beginners' : 'harder'}</span></div>
                <p className="small">{a.summary}</p>
                <details>
                  <summary className="small dim sans" style={{ cursor: 'pointer' }}>All nodes ({a.nodes.length})</summary>
                  <ul className="clean" style={{ marginTop: 6 }}>
                    {a.nodes.map((n) => (
                      <li key={n.name} className="asc-node">
                        <PassiveIcon name={n.name} kind={n.notable ? 'ascendancy' : 'small'} />
                        <span>
                          <span className={n.notable ? 'hl' : ''}>{n.name}</span>
                          <div className="small" style={{ color: 'var(--c-mod)' }}>{n.effect}</div>
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** The build's passive plan. Nodes you've allocated (read from the game log) turn green.
 *  Entries like 'Search the tree: "Shade"' can't be matched to one node, so they show the search hint instead.
 *  Icon and effect text come from the wiki (or poe2db for 1.0 nodes the wiki lacks). */
export function PassiveList({ build, compact = false }: { build: Build; compact?: boolean }) {
  const { passives } = useMine();
  const info = passiveInfo;
  const taken = (name: string) => passives.has(name.toLowerCase()) || passives.has(name.replace(/\s*\(.*\)$/, '').toLowerCase());
  const rows = build.passives.map((p) => ({ p, ok: taken(p.name), search: /^Search the tree/i.test(p.name) }));
  const shown = compact ? rows.filter((r) => !r.ok).slice(0, 6) : rows;
  const done = rows.filter((r) => r.ok).length;
  return (
    <div>
      {passives.size > 0 && <div className="small sans good-t" style={{ marginBottom: 6 }}>✓ {done} of the build's key nodes taken · {passives.size} passives allocated in total (from the log)</div>}
      <div className="passive-list">
        {shown.map(({ p, ok, search }, i) => (
          <div key={i} className={`passive ${ok ? 'ok' : ''} ${p.kind}`}>
            <PassiveIcon name={p.name} kind={p.kind} />
            <span>
              <span className="p-name">{ok && '✓ '}{p.name}</span>
              <span className={`chip ${p.kind === 'keystone' ? 'gold' : ''}`} style={{ marginLeft: 8 }}>{p.kind}</span>
              {p.when && <span className="faint small sans"> · {p.when}</span>}
              {info(p.name)?.stats.length ? (
                <div className="p-stats">{info(p.name)!.stats.map((x) => <div key={x}>{x}</div>)}</div>
              ) : null}
              <div className="p-why">💡 {p.why}</div>
            </span>
          </div>
        ))}
        {compact && rows.length > shown.length && <div className="small faint sans">{rows.length - shown.length} more on the Build Guide's Passive tree tab{done ? ` (${done} already taken)` : ''}.</div>}
      </div>
    </div>
  );
}
