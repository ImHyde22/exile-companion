import { useLevel, useStore } from '../lib/store';
import { activeBuild, classes, currentStep, partyTips } from '../data';
import { Setup } from '../components/Setup';

export function Party() {
  const { s, d } = useStore();
  const chars = Object.values(s.characters);
  const level = useLevel();
  const friend = chars.find((c) => c.name !== s.me);

  return (
    <div>
      <h1>Party: Shadow + Monk</h1>
      <p className="lead">How your two classes help each other, what to share, and both builds side by side so you can check your friend's setup too.</p>

      <h2>Playing together</h2>
      <div className="grid g2">
        {partyTips.map((t) => (
          <div key={t.title} className="panel">
            <h3>{t.title}</h3>
            <ul className="bul small">{t.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        ))}
      </div>

      <h2>Both builds right now</h2>
      <p className="small dim sans">What each of you should be using at your current level{friend ? ` (your friend ${friend.name} is level ${friend.level})` : ''}.</p>
      <div className="grid g2">
        {classes.map((c) => {
          const b = activeBuild(c.id, s.buildId[c.id]);
          if (!b) return null;
          return (
            <div key={c.id} className="panel framed">
              <div className="row between">
                <h3>{c.name}: {b.name}</h3>
                <button className="btn sm ghost" onClick={() => d({ type: 'set', patch: { classId: c.id, tab: 'build' } })}>open</button>
              </div>
              <p className="small">{b.tagline}</p>
              {(() => {
                const lv = c.id === s.classId ? level : friend?.level ?? level;
                const st = currentStep(b, lv);
                return (
                  <>
                    <div className="small sans" style={{ margin: '8px 0 4px' }}><span className="chip gold">Lv {lv}</span> {st.title}</div>
                    <div className="grid">{st.setups.slice(0, 4).map((su, i) => <Setup key={i} setup={su} />)}</div>
                  </>
                );
              })()}
            </div>
          );
        })}
      </div>

      <h2>Characters seen in your log</h2>
      {chars.length ? (
        <>
          <p className="small dim sans">Pick which one is you. Level-ups from party members in your area also show up here.</p>
          <table className="t">
            <thead><tr><th>Name</th><th>Class</th><th>Level</th><th /></tr></thead>
            <tbody>
              {chars.map((c) => (
                <tr key={c.name}>
                  <td className="hl">{c.name}</td>
                  <td>{c.ascendancy}</td>
                  <td>{c.level}</td>
                  <td>{s.me === c.name ? <span className="chip gold">me</span> : <button className="btn sm ghost" onClick={() => d({ type: 'set', patch: { me: c.name } })}>this is me</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : <p className="empty">Level up once with the game running and your character appears here.</p>}
    </div>
  );
}
