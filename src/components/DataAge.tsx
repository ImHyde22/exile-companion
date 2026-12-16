import { meta } from '../data';
import { useStore } from '../lib/store';

/** Warns when the game has updated since the companion's data was checked, or the data is simply old.
 *  The game build comes from the "Build Revision" line the client writes to Client.txt at startup. */
export function DataAge({ always = false }: { always?: boolean }) {
  const { s } = useStore();
  const days = Math.floor((Date.now() - new Date(meta.checkedDate).getTime()) / 864e5);
  const newer = s.gameBuild > meta.gameBuild;
  if (!newer && days <= 60 && !always) return null;
  if (!newer && days <= 60) {
    return <p className="small dim sans">Data matches your game (build {s.gameBuild || meta.gameBuild}), checked {days} day{days === 1 ? '' : 's'} ago.</p>;
  }
  return (
    <div className="data-age">
      ⚠ {newer
        ? <>The game has updated since this companion's data was checked (build {meta.gameBuild} → {s.gameBuild}). Gems, passives and uniques may have changed.</>
        : <>This companion's game data is {days} days old. Patches since then may have changed gems, passives and uniques.</>}
      {' '}Refresh it with <code>npm run data</code> in the project folder, or get a newer copy.
    </div>
  );
}
