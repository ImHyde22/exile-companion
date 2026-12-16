# Exile Companion (Path of Exile 2)

An always-on-top overlay for PoE2 1.0 (Conquerors of Wraeclast), built for a Shadow + Monk duo.

## What's in it

- **Right Now:** your zone, area level (with an XP warning if you're over or under-levelled), the boss and permanent bonus in the zone, your gem setup for your current level, and what changes next.
- **Build Guide:** three proven builds per class (Shadow: Freeze & Concussive Trapper, Dagger Assassin, Shrapnel & Dart Trap; Monk: Falling Thunder, Ice & Storm Wave, Poisonburst Chayula), each with an explanation, a leveling gem timeline, the endgame setup, passive tree order, ascendancy order, defences and common mistakes.
- **Skill Gems:** all 900+ gems as in-game tooltips, taken from the game files, searchable and filterable by class, kind, tag and level.
- **Gear & Uniques:** wanted stats per slot, uniques for your build, and a searchable catalogue of every unique.
- **Campaign:** all six acts with bosses, the permanent bonuses checklist, and auto-ticking zones.
- **Item Check:** press Ctrl+C on an item in game and the app scores it against your build, or tells you it's better for your friend.
- **Party:** how Shadow and Monk work together, loot sharing, and both builds at your current level.
- **Level-up popups** telling you which gems to swap in.

## Run it

```
npm install
npm run dev        # overlay + hot reload
npm run start      # production build, then the overlay
npm run dist       # portable ExileCompanion.exe in release/
```

Hotkeys (change them in Settings):
- `Ctrl+Shift+Space`: show or hide
- `Ctrl+Shift+X`: click-through
- `Ctrl+Shift+D`: re-check the clipboard item

Set the game to **Windowed Fullscreen** so the overlay can sit on top.

## Is it safe?

The app only reads `logs/Client.txt` (zone, level, deaths, party joins) and reads the clipboard once each time you press Ctrl+C. That follows GGG's third-party tool policy. It never sends input to the game, and never reads game memory, game files or network traffic.

## Data

- `npm run data` refreshes gems, zones, uniques and icons from the RePoE PoE2 export (the game's own files) and the PoE2 wiki (unique mods, CC BY-NC-SA 3.0).
- `npm run check` verifies every gem and unique named in the builds still exists.
- Builds live in `src/data/builds/*.ts`, sourced from Maxroll, metaroad and poe.ninja popularity in launch week (Dec 2026).

Fan project. Not affiliated with Grinding Gear Games.
