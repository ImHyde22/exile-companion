import { useStore } from '../lib/store';
import { partyTips } from '../data';

export function Party() {
  const { s, d } = useStore();
  const chars = Object.values(s.characters);

  return (
    <div>
      <h1>Party</h1>

      <h2>Who is with you</h2>
      {s.inArea.length ? (
        <div className="row">{s.inArea.map((n) => <span key={n} className="chip gold">👤 {n}</span>)}</div>
      ) : <p className="empty">Nobody has joined your area since you entered it.</p>}

      <h2>Tips</h2>
      <div className="grid g3">
        {partyTips.map((t) => (
          <div key={t.title} className="panel">
            <h3>{t.title}</h3>
            <ul className="bul small">{t.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        ))}
      </div>

      <h2>Which character is you?</h2>
      {chars.length ? (
        <>
          <p className="small dim sans">The game log also shows party members levelling up. Pick yours so the companion follows the right level.</p>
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
