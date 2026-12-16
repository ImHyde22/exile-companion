import { useState } from 'react';
import { useLevel, useStore } from '../lib/store';
import { acts, findZone, xpPenalty } from '../data';

const KIND = {
  boss: { label: 'Kill a boss', chip: '', text: 'Kill the named boss; the bonus is applied on the spot.' },
  item: { label: 'Quest item', chip: '', text: 'A boss or zone drops a glowing quest item. Use it, or bring it to the NPC named (they have a marker over their head).' },
  choice: { label: 'Pick one', chip: '', text: 'You choose one of several bonuses. The text says which is the safe pick.' },
  trial: { label: 'Ascendancy', chip: 'gold', text: 'A trial that unlocks your subclass and its powerful ascendancy points.' },
} as const;

export function Campaign() {
  const { s, d } = useStore();
  const level = useLevel();
  const cur = s.zone ? findZone(s.areaId) ?? findZone(s.zone) : undefined;
  const [open, setOpen] = useState<string>(cur?.act.name ?? acts[0]?.name);
  const rewards = acts.flatMap((a) => a.zones.filter((z) => z.reward).map((z) => ({ act: a.name, z })));
  const key = (z: string) => `zone:${z}`;
  const rkey = (z: string) => `reward:${z}`;

  return (
    <div>
      <h1>Campaign</h1>
      <p className="lead">Every zone in order with what matters there. The zone you're in lights up, and zones you've entered tick themselves off.</p>

      <h2>Permanent bonuses: don't skip these</h2>
      <div className="panel" style={{ marginBottom: 12 }}>
        <p className="small" style={{ marginTop: 0 }}>
          Most zones only give XP and loot. These {rewards.length} spots give your character something <b>for good</b>: extra
          passive skill points (the same points you get from levelling, so missing one means a smaller tree), <b>Spirit</b> (what
          lets you run Heralds and other always-on buffs), resistances or life. They're easy to walk past, and the game doesn't remind you.
        </p>
        <div className="grid g2 small sans" style={{ gap: '4px 16px' }}>
          {(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => (
            <div key={k}><span className={`chip ${KIND[k].chip}`}>{KIND[k].label}</span> <span className="dim">{KIND[k].text}</span></div>
          ))}
        </div>
        <p className="small dim sans" style={{ marginBottom: 0 }}>
          Missed one? Open the world map and take a waypoint back; they stay available. Tick a box when you have one. Press P in game to see your unspent passive points.
        </p>
      </div>
      <div className="grid g2">
        {rewards.map(({ act, z }) => {
          const done = !!s.checked[rkey(z.name)];
          const k = KIND[z.rkind ?? 'boss'];
          return (
            <label key={z.name + z.reward} className="panel bonus" style={{ opacity: done ? 0.5 : 1 }}>
              <input type="checkbox" checked={done} onChange={(e) => d({ type: 'check', id: rkey(z.name), on: e.target.checked })} style={{ accentColor: '#c8a96a', marginTop: 3 }} />
              <span>
                <span className="reward">{z.reward}</span>
                <div className="row small sans" style={{ gap: 6, margin: '3px 0' }}>
                  <span className={`chip ${k.chip}`}>{k.label}</span>
                  <span className="hl">{z.name}</span>
                  <span className="faint">{act}{z.areaLevel ? ` · area ${z.areaLevel}` : ''}</span>
                </div>
                {z.how && <div className="small dim">{z.how}</div>}
              </span>
            </label>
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
