export const meta = {
  patch: 'PoE2 1.0.0b · Conquerors of Wraeclast',
  checked: '16 Dec 2026',
  /** Game build (Client.txt "Build Revision") the data was checked against. Update after running npm run data on a new patch. */
  gameBuild: 334262,
  checkedDate: '2026-12-16',
  safety: [
    'Reads Client.txt, the text log the game writes for exactly this kind of use (same as Exiled Exchange 2, Exile-UI and the leveling overlays). GGG allows reading the log "as long as the user is aware" of it.',
    'Item check reads the clipboard once, right after YOU press Ctrl+C on an item, which follows GGG\'s rule of one read per manual key press. It never polls the clipboard.',
    'Never sends a key press, click or chat message to the game; nothing is automated.',
    'Never reads or touches game memory, files or network traffic (that is what gets accounts banned).',
    'It is a separate window drawn on top of the game; it does not hook into the game\'s rendering.',
  ],
  notes: [
    'Shadow is 5 days old: builds are launch-week builds from Maxroll and metaroad, checked against poe.ninja popularity. Expect hotfixes.',
    'Gem descriptions, tags and icons come straight from the game files (RePoE export of PoE2 1.0.0.4.3). Unique mods come from the PoE2 wiki (CC BY-NC-SA).',
    'Refresh game data with: npm run data, then set gameBuild in src/data/meta.ts to the new Build Revision.',
    'Hotfix 4 (Dec 12): Shroud temporarily cannot kill enemies or inflict damaging ailments.',
  ],
};
