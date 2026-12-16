import { useState } from 'react';
import { useStore } from '../lib/store';
import { activeBuild, classes, findUnique } from '../data';
import { judgeItem, type ParsedItem } from '../lib/item';
import { ItemTooltip } from '../components/Tooltip';

function Verdict({ item }: { item: ParsedItem }) {
  const { s } = useStore();
  const verdicts = classes.map((c) => {
    const b = activeBuild(c.id, s.buildId[c.id]);
    return { cls: c, build: b, v: judgeItem(item, b) };
  });
  const mine = verdicts.find((x) => x.cls.id === s.classId)!;
  const other = verdicts.find((x) => x.cls.id !== s.classId)!;
  const highlight = new Set(mine.v.hits.map((h) => h.mod!.text));
  const uniq = item.rarity === 'Unique' ? findUnique(item.name) : undefined;
  const t = mine.v.totals;

  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(280px, 380px) 1fr', alignItems: 'start' }}>
      <ItemTooltip item={item} highlight={highlight} />
      <div>
        {item.unidentified && <p className="warn-t">Unidentified: read a Scroll of Wisdom on it (or ask the party) before judging it.</p>}
        {uniq ? (
          <div className="panel framed">
            <h3 style={{ color: 'var(--c-unique)' }}>{uniq.name} is on your list</h3>
            <p className="small">{uniq.why}</p>
            <span className="chip gold">{uniq.when}</span>
          </div>
        ) : item.rarity === 'Unique' ? (
          <div className="panel"><p className="small">Unique not used by your build. Check the trade site or vendor it; some uniques are worth a lot.</p></div>
        ) : mine.v.verdict === 'unknown' ? (
          <div className="panel"><p className="small">Your build has no stat list for "{item.itemClass}".</p></div>
        ) : (
          <div className="panel framed">
            <div className="row between">
              <div>
                <div className="dim small sans">For you ({mine.build?.name})</div>
                <div className={`verdict ${mine.v.verdict}`}>{{ great: 'Great: equip it', good: 'Good: upgrade if yours is weaker', meh: 'Meh: only if empty slot', skip: 'Skip it' }[mine.v.verdict]}</div>
              </div>
              <div style={{ width: 160 }}>
                <div className="meter"><i style={{ width: `${mine.v.score}%` }} /></div>
                <div className="faint small sans" style={{ textAlign: 'right' }}>{mine.v.score}% of wanted stats</div>
              </div>
            </div>
            <div className="grid g2" style={{ marginTop: 10 }}>
              <div>
                <div className="good-t small sans">Has</div>
                <ul className="clean small">{mine.v.hits.map((h) => <li key={h.stat.label}>✔ {h.stat.label}{h.stat.weight === 3 ? ' (must have)' : ''}</li>)}</ul>
                {!mine.v.hits.length && <div className="faint small">none of your wanted stats</div>}
              </div>
              <div>
                <div className="bad-t small sans">Missing</div>
                <ul className="clean small dim">{mine.v.misses.map((h) => <li key={h.stat.label}>✗ {h.stat.label}{h.stat.weight === 3 ? ' (must have)' : ''}</li>)}</ul>
              </div>
            </div>
          </div>
        )}
        <div className="row small sans" style={{ marginTop: 10 }}>
          {t.life > 0 && <span className="chip good">+{t.life} life</span>}
          {t.es > 0 && <span className="chip">+{t.es} energy shield</span>}
          {t.resists > 0 && <span className="chip good">+{t.resists}% total elemental res</span>}
          {t.chaos > 0 && <span className="chip">+{t.chaos}% chaos res</span>}
          {t.move > 0 && <span className="chip gold">{t.move}% movement speed</span>}
          {t.spirit > 0 && <span className="chip gold">+{t.spirit} spirit</span>}
          {item.itemLevel && <span className="chip">ilvl {item.itemLevel}</span>}
        </div>
        {other.v.verdict !== 'unknown' && other.v.score > mine.v.score + 10 && (
          <div className="panel" style={{ marginTop: 10, borderColor: '#3b5a33' }}>
            ⚭ Better for your <span className="hl">{other.cls.name}</span> friend ({other.build?.name}): {other.v.score}% match. Drop it for them.
          </div>
        )}
      </div>
    </div>
  );
}

export function Items() {
  const { s, d } = useStore();
  const [paste, setPaste] = useState('');
  const [pick, setPick] = useState(0);
  const item = s.items[pick] ?? s.items[0];

  return (
    <div>
      <h1>Item check</h1>
      <p className="lead">Hover an item in game and press <kbd>Ctrl</kbd>+<kbd>C</kbd> (or <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>C</kbd> for mod tiers). The companion reads it from the clipboard and tells you whether it's good for your build, or your friend's.</p>
      {s.items.length > 1 && (
        <div className="row" style={{ margin: '10px 0' }}>
          {s.items.map((it, i) => (
            <button key={i} className={`chip ${i === pick ? 'gold' : ''}`} style={{ cursor: 'pointer', color: it.rarity === 'Unique' ? 'var(--c-unique)' : it.rarity === 'Rare' ? 'var(--c-rare)' : undefined }} onClick={() => setPick(i)}>
              {it.name}
            </button>
          ))}
        </div>
      )}
      {item ? <div style={{ marginTop: 12 }}><Verdict item={item} /></div> : <p className="empty">No item copied yet.</p>}

      <h2>Paste an item</h2>
      <p className="small dim sans">For items your friends link in chat, or if clipboard watching is off.</p>
      <textarea
        value={paste}
        onChange={(e) => setPaste(e.target.value)}
        placeholder={'Item Class: Rings\nRarity: Rare\n...'}
        style={{ width: '100%', height: 120, background: '#0e0b08', color: 'var(--text)', border: '1px solid var(--line-2)', borderRadius: 3, padding: 8, fontFamily: 'Consolas, monospace', fontSize: 12 }}
      />
      <button className="btn" style={{ marginTop: 6 }} onClick={() => { d({ type: 'item', text: paste }); setPick(0); setPaste(''); }}>Check item</button>
    </div>
  );
}
