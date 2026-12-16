import type { SkillSetup } from '../lib/types';
import { GemName } from './Tooltip';

/** One skill and the supports socketed into it, each with its in-game icon. */
export function Setup({ setup }: { setup: SkillSetup }) {
  return (
    <div className="setup">
      <GemName name={setup.skill} size="lg" />
      {setup.supports.length > 0 && (
        <div className="supports">
          {setup.supports.map((s) => <GemName key={s} name={s} size="sm" />)}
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
export function GemLegend() {
  return (
    <div className="gem-legend">
      <span>Icons look exactly like in game. Border colour =</span>
      <span><i className="key str" /> Strength</span>
      <span><i className="key dex" /> Dexterity</span>
      <span><i className="key int" /> Intelligence</span>
      <span>· Hover for details</span>
    </div>
  );
}
