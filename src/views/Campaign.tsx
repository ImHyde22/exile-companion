import { useState } from 'react';
import { useLevel, useStore } from '../lib/store';
import { acts, findZone, xpPenalty } from '../data';
import pictures from '../data/generated/pictures.json';
import { Hover } from '../components/Tooltip';

const PICS = pictures as Record<string, string>;

const KIND = {
  boss: { icon: '💀', label: 'Kill a boss', chip: '', text: 'Kill the named boss; the bonus is applied on the spot.' },
  item: { icon: '📦', label: 'Quest item', chip: '', text: 'A boss or zone drops a glowing quest item. Use it, or bring it to the NPC named (they have a marker over their head).' },
  choice: { icon: '⚖️', label: 'Pick one', chip: '', text: 'You choose one of several bonuses. The text says which is the safe pick.' },
  trial: { icon: '🏛️', label: 'Ascendancy', chip: 'gold', text: 'A trial that unlocks your subclass and its powerful ascendancy points.' },
} as const;

export function Campaign() {
  const { s, d } = useStore();
  const level = useLevel();
  const cur = s.zone ? findZone(s.areaId) ?? findZone(s.zone) : undefined;
  const [open, setOpen] = useState<string>(cur?.act.name ?? acts[0]?.name);
  const rewards = acts.flatMap((a) => a.zones.filter((z) => z.reward).map((z) => ({ act: a.name, z })));
  const key = (z: string) => `zone:${z}`;
  const rkey = (z: string) => `reward:${z}`;
  const counts = { done: 0, visited: 0, todo: 0 };
  for (const { z } of rewards) counts[s.checked[rkey(z.name)] ? 'done' : s.checked[key(z.name)] ? 'visited' : 'todo']++;

  return (
    <div>
      <h1>Campaign</h1>

      <h2>Permanent bonuses</h2>
      <div className="bonus-summary">
        <span className="bs done">✓ {counts.done} done</span>
        <span className="bs visited">👣 {counts.visited} visited, not ticked</span>
        <span className="bs todo">○ {counts.todo} not reached</span>
        <span className="small dim sans">Extra passive points, Spirit, life and resistances, kept for good. The game log shows which zones you've been in, not what you picked up, so tick <b>Done</b> when you have one.</span>
      </div>
      <div className="row small sans" style={{ gap: 8, margin: '8px 0 10px' }}>
        {(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => (
          <span key={k} className="chip" title={KIND[k].text}>{KIND[k].icon} {KIND[k].label}</span>
        ))}
        <span className="faint">Hover a picture to see it bigger.</span>
      </div>
      <div className="bonus-grid">
        {rewards.map(({ act, z }) => {
          const done = !!s.checked[rkey(z.name)];
          const visited = !!s.checked[key(z.name)];
          const state = done ? 'done' : visited ? 'visited' : 'todo';
          const k = KIND[z.rkind ?? 'boss'];
          const boss = z.pic ? PICS[`bosses:${z.pic}`] : undefined;
          const scene = PICS[`zones:${z.name}`];
          const img = boss ?? scene;
          return (
            <div key={z.name + z.reward} className={`bonus-card ${state}`}>
              {img ? (
                <Hover tip={<div className="tt"><div className="tt-body pic-tip">
                  {boss && <><img src={boss} alt="" /><div className="small sans dim">{z.pic}</div></>}
                  {scene && <><img src={scene} alt="" /><div className="small sans dim">{z.name}</div></>}
                </div></div>}>
                  <img className="bonus-pic" src={img} alt="" />
                </Hover>
              ) : <div className="bonus-pic none">{k.icon}</div>}
              <div className="bonus-main">
                <div className="row between" style={{ alignItems: 'flex-start' }}>
                  <span className="reward">{z.reward}</span>
                  <button className={`done-btn ${state}`} onClick={() => d({ type: 'check', id: rkey(z.name), on: !done })}>
                    {done ? '✓ Done' : visited ? 'Got it?' : 'Mark done'}
                  </button>
                </div>
                <div className="row small sans" style={{ gap: 6, margin: '3px 0' }}>
                  <span className="chip">{k.icon} {k.label}</span>
                  <span className="hl">{z.name}</span>
                  <span className="faint">{act}{z.areaLevel ? ` · area ${z.areaLevel}` : ''}</span>
                  {visited && !done && <span className="chip warn">👣 you've been here</span>}
                </div>
                {z.needs && <div className="needs">🔑 Needs: {z.needs}</div>}
                {!done && z.how && <div className="small dim">{z.how}</div>}
              </div>
            </div>
          );
        })}
      </div>

      <h2>Acts</h2>
      <div className="tabs">
        {acts.map((a) => (
          <button key={a.name} className={open === a.name ? 'active' : ''} onClick={() => setOpen(a.name)}>
            {a.name}{cur?.act.name === a.name ? ' •' : ''}
          </button>
        ))}
      </div>
      {acts.filter((a) => a.name === open).map((a) => (
        <div key={a.name}>
          {a.title && <p className="dim">{a.title}</p>}
          <div className="panel" style={{ padding: 6 }}>
            {a.zones.map((z) => {
              const isCur = cur?.zone === z;
              const done = !!s.checked[key(z.name)];
              const pen = z.areaLevel ? xpPenalty(level, z.areaLevel) : null;
              return (
                <div key={z.name} className={`zone ${isCur ? 'current' : ''} ${done && !isCur ? 'done' : ''}`}>
                  <input type="checkbox" checked={done} onChange={(e) => d({ type: 'check', id: key(z.name), on: e.target.checked })} />
                  <div>
                    <div className="zn">
                      {z.name}
                      {z.optional && <span className="chip" style={{ marginLeft: 8 }}>optional</span>}
                      {isCur && <span className="chip good" style={{ marginLeft: 8 }}>you are here</span>}
                    </div>
                    {z.boss && <div className="small">Boss: <span className="hl">{z.boss}</span></div>}
                    {z.reward && <div className="reward">★ {z.reward}</div>}
                    {z.note && <div className="small dim">{z.note}</div>}
                  </div>
                  <div className="meta" style={{ textAlign: 'right' }}>
                    {z.areaLevel ? <>area {z.areaLevel}</> : null}
                    {pen && pen.mult < 0.999 && <div className={pen.diff > 0 ? 'warn-t' : 'bad-t'}>{pen.diff > 0 ? 'over' : 'under'}-levelled</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
