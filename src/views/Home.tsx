import { useEffect, useState } from 'react';
import { isTown, useLevel, useStore } from '../lib/store';
import { activeBuild, classes, currentStep, findZone, nextStep, xpPenalty, meta } from '../data';
import { GemLegend, Setup } from '../components/Setup';
import { SLOT_NAME, StatRow, slotIcon } from './Gear';
import { GemName } from '../components/Tooltip';

function since(t: number) {
  const s = Math.floor((Date.now() - t) / 1000);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export function Home() {
  const { s, d } = useStore();
  const level = useLevel();
  const cls = classes.find((c) => c.id === s.classId)!;
  const build = activeBuild(s.classId, s.buildId[s.classId]);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 5000); return () => clearInterval(t); }, []);

  const zone = s.zone ? findZone(s.areaId) ?? findZone(s.zone) : undefined;
  const pen = xpPenalty(level, s.areaLevel);
  const step = build && currentStep(build, level);
  const next = build && nextStep(build, level);

  return (
    <div>
      <div className="row between">
        <div>
          <h1>{cls.name}{build ? <span className="dim" style={{ fontSize: 18 }}> · {build.name}</span> : null}</h1>
          <div className="dim sans small">{meta.patch} · data checked {meta.checked}</div>
        </div>
        {build && <button className="btn" onClick={() => d({ type: 'set', patch: { tab: 'build' } })}>Open build guide</button>}
      </div>

      <div className="grid g3" style={{ marginTop: 16 }}>
        <div className="panel framed">
          <div className="dim small sans">Where you are</div>
          {s.zone ? (
            <>
              <h3 style={{ fontSize: 22, marginTop: 4 }}>{s.zone}</h3>
              <div className="row small sans">
                {isTown(s.areaId) ? <span className="chip good">Town</span> : s.areaLevel > 0 && <span className="chip">Area level {s.areaLevel}</span>}
                {zone && <span className="chip gold">{zone.act.name}</span>}
                <span className="chip">here {since(s.zoneSince)}</span>
              </div>
              {s.areaLevel > 0 && !isTown(s.areaId) && (
                <p className="small sans" style={{ marginTop: 8 }}>
                  {pen.mult >= 0.999 ? (
                    <span className="good-t">Full experience: you're within {pen.safe} levels of this area.</span>
                  ) : pen.diff > 0 ? (
                    <span className="warn-t">You're {pen.diff} levels above this area: only {Math.round(pen.mult * 100)}% XP. Move on.</span>
                  ) : (
                    <span className="bad-t">You're {-pen.diff} levels below this area ({Math.round(pen.mult * 100)}% XP). Monsters will hit hard; farm the previous zone a bit.</span>
                  )}
                </p>
              )}
              {zone?.zone.note && <p className="small">{zone.zone.note}</p>}
              {zone?.zone.reward && <div className="reward">★ {zone.zone.reward}</div>}
              {zone?.zone.boss && <div className="small dim">Boss: <span className="hl">{zone.zone.boss}</span></div>}
            </>
          ) : (
            <p className="empty">Start the game and enter a zone. The companion reads your zone and level from the game's log file.</p>
          )}
        </div>

        <div className="panel framed">
          <div className="dim small sans">You</div>
          <h3 style={{ fontSize: 22, marginTop: 4 }}>Level {level}</h3>
          <div className="row small sans">
            {s.characters[s.me] && <span className="chip gold">{s.characters[s.me].ascendancy}</span>}
            <span className={`chip ${s.deaths ? 'bad' : ''}`}>{s.deaths} death{s.deaths === 1 ? '' : 's'} this session</span>
          </div>
          {next && (
            <p className="small" style={{ marginTop: 10 }}>
              Next change at <span className="hl">level {next.level}</span>: {next.title}
            </p>
          )}
          {level < 33 && <p className="small dim">Tip: you can pick your ascendancy after the Trial of the Sekhemas (Act 2) or the Trial of Chaos (Act 3). Do it as soon as you can.</p>}
        </div>

        <div className="panel framed">
          <div className="dim small sans">Party</div>
          {s.inArea.length ? (
            <ul className="clean" style={{ marginTop: 6 }}>
              {s.inArea.map((n) => <li key={n}>⚭ <span className="hl">{n}</span> <span className="dim small">in your area</span></li>)}
            </ul>
          ) : (
            <p className="empty" style={{ paddingTop: 6 }}>No one has joined your area since you entered it.</p>
          )}
          <button className="btn sm" onClick={() => d({ type: 'set', patch: { tab: 'party' } })}>Shadow + Monk duo tips</button>
        </div>
      </div>

      {build && step && (
        <>
          <h2>Your skills at level {level}</h2>
          <div className="row" style={{ marginBottom: 8 }}>
            <span className="chip gold">Lv {step.level}+</span>
            <span className="hl">{step.title}</span>
          </div>
          <GemLegend />
          <div className="grid g2" style={{ marginTop: 8 }}>
            {step.setups.map((su, i) => <Setup key={i} setup={su} />)}
          </div>
          {step.notes?.length ? <ul className="bul small" style={{ marginTop: 8 }}>{step.notes.map((n, i) => <li key={i}>{n}</li>)}</ul> : null}
          {next && (
            <div className="panel" style={{ marginTop: 12 }}>
              <div className="row between">
                <span><span className="dim">Coming up at level</span> <span className="hl">{next.level}</span>: {next.title}</span>
                <span className="row">{next.setups.slice(0, 3).map((su) => <GemName key={su.skill} name={su.skill} socket />)}</span>
              </div>
            </div>
          )}

          <h2>Gear to look for</h2>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
            {build.gear.slice(0, 8).map((g) => (
              <div key={g.slot} className="panel slot-card">
                <div className="slot-head">
                  <img className="slot-ico" src={slotIcon(g)} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
                  <h3>{SLOT_NAME[g.slot] ?? g.slot}</h3>
                </div>
                {[...g.stats].sort((a, b) => b.weight - a.weight).filter((x) => x.weight >= 2).slice(0, 3).map((x) => <StatRow key={x.label} x={x} compact />)}
              </div>
            ))}
          </div>
        </>
      )}

      <h2>Activity</h2>
      {s.feed.length ? (
        <ul className="clean feed">
          {s.feed.slice(0, 15).map((f, i) => (
            <li key={i}><span className="faint">{new Date(f.t).toLocaleTimeString()}</span> · <b className={f.kind === 'death' ? 'bad-t' : f.kind === 'level' ? 'good-t' : ''}>{f.text}</b></li>
          ))}
        </ul>
      ) : <p className="empty">Zone changes, level ups, deaths and party joins show up here while you play.</p>}
    </div>
  );
}
