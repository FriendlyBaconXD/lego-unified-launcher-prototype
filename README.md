# LEGO Unified Launcher (Prototype)

Prototype for a single launcher that brings TT Games LEGO titles together under one library, one profile system, and one shared control panel.

## Key product note

**Game detection must be driven by Steam, Epic, and Xbox integrations.**

- The launcher should detect whether a supported LEGO game is in the user's Steam/Epic/Xbox library.
- If the game is owned but not installed, the launcher should show its status and **redirect the user to install it** through the appropriate platform (Steam/Epic/Xbox).
- If the game is not owned, the launcher should show it as unavailable/not owned and offer the official store/platform page.
- The launcher should not bypass platform ownership, DRM, or authentication. It only detects, deep-links, and launches through official platform flows.

## Prototype scope

This prototype focuses on the foundation:

- Unified game manifest/registry for TT Games LEGO titles
- Platform integration interfaces (Steam/Epic/Xbox)
- Detection result model (`owned`, `installed`, `not-installed`, `not-owned`, `unknown`)
- Install/launch redirection targets
- Shared settings/profile concept
- Character catalog concept (cross-game tracking, not cross-game unlocking)
- Mod integration concept (QuickBMS/TTGames script workflow managed by per-game adapters)

## What this is not

- Not a game unlocker
- Not a DRM bypass
- Not a redistribution of game files/assets
- Not a universal mod format for every LEGO title

## Planned architecture

```text
UI (library / characters / mods / settings)
  -> Launcher core
     -> Game registry
     -> Platform integrations (Steam, Epic, Xbox)
     -> Save/profile manager
     -> Mod manager (QuickBMS adapter workflow)
     -> Per-game adapters
```

## Detection flow

```text
Scan platform libraries
  -> Match known TT Games LEGO app IDs / product IDs
  -> Return status per game
      - installed: enable Play
      - owned but not installed: enable Install (redirect to platform)
      - not owned: enable Store page
      - unknown: allow manual locate
```

## Mod workflow note

For titles that require extraction, the launcher should orchestrate user-provided QuickBMS + TT Games `.bms` scripts:

1. Detect game/version.
2. Extract to a separate mod workspace (never overwrite originals by default).
3. Apply enabled mods.
4. Reimport/build modded copy only when the game adapter supports it safely.
5. Launch vanilla or modded profile.

## Run the prototype

```bash
npm install
npm test
npm run demo:detect   # CLI detection output
npm run start         # launch local UI (http://127.0.0.1:4173)
```

`npm run demo:detect` scans local Steam/Epic/Xbox signals and prints a normalized action per game:
- `Play` when installed
- `Install` (platform redirect) when owned but not installed
- `Open Store` / manual locate fallback when not owned or unknown

`npm run start` serves a local interface (Library / Characters / Mods / Settings) backed by the same detection core (`/api/detect`).

## Next steps

- Add Steam API enrichment for owned-but-not-installed detection when local manifests are insufficient.
- Replace placeholder Epic/Xbox product IDs with verified IDs.
- Add per-game adapter definitions for config/save/mod support.
- Build a desktop UI (Tauri/Electron/.NET) on top of this core.
