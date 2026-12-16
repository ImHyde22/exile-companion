import type { SkillSetup } from '../lib/types';
import { GemName } from './Tooltip';
import { findGem } from '../data';

/** One skill and the supports socketed into it, each with its in-game icon. */
export function Setup({ setup, track = false, tag }: { setup: SkillSetup; track?: boolean; tag?: 'new' | 'changed' }) {
  return (
    <div className={`setup ${tag ?? ''}`}>
      {tag && <span className={`setup-tag ${tag}`}>{tag === 'new' ? 'NEW' : 'UPDATED'}</span>}
      <GemName name={setup.skill} size="lg" track={track} />
      {setup.supports.length > 0 && (
        <div className="supports">
          {findGem(setup.skill)?.kind === 'meta' && <span className="meta-hint">socketed inside:</span>}
          {setup.supports.map((s) => <GemName key={s} name={s} size="sm" track={track} owner={setup.skill} />)}
        </div>
      )}
      {setup.note && <div className="note">{setup.note}</div>}
    </div>
  );
}

export function Stars({ n, of = 5 }: { n: number; of?: number }) {
  return (
    <span className="stars">
      {'★'.repeat(n)}
      <span className="off">{'★'.repeat(of - n)}</span>
    </span>
  );
}

/** One-line key: icons match the game, the border colour is the attribute. */
export function GemLegend({ track = false }: { track?: boolean }) {
  return (
    <div className="gem-legend">
      <span>Icons look exactly like in game. Border colour =</span>
      <span><i className="key str" /> Strength</span>
      <span><i className="key dex" /> Dexterity</span>
      <span><i className="key int" /> Intelligence</span>
      <span>· Hover for details{track ? ' · Click a gem once you have it: it turns green' : ''}</span>
    </div>
  );
}
