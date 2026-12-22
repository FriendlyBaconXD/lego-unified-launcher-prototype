# Architecture (Prototype)

## Goal

Provide one launcher experience for TT Games LEGO titles while keeping each game independent.

## Core rule for detection

Game detection is a **Steam/Epic/Xbox integration** responsibility.

For each known game/platform reference:

1. Detect whether the title is in the user's library/entitlements (when platform APIs/manifests allow).
2. Detect whether it is installed locally.
3. Return a normalized state:
   - `installed`
   - `owned-not-installed`
   - `not-owned`
   - `unknown`
4. Expose the correct platform action:
   - installed -> launch via platform
   - owned but not installed -> **redirect to platform install flow**
   - not owned/unknown -> open store page or allow manual locate

This keeps ownership/DRM/auth with the platform.

## Components

- `src/core/types.ts` - shared domain model.
- `src/core/game-registry.ts` - supported LEGO titles and platform IDs.
- `src/integrations/*` - Steam/Epic/Xbox adapters.
- `src/demo/detect.ts` - CLI-style detection demo.
- `src/ui/index.html` - static UI mock.

## Future adapters

Per-game adapters should handle:

- config paths and supported settings
- save locations and backup rules
- mod support (QuickBMS extraction/reimport capabilities)
- launch arguments
- process detection for overlay/hooks

## Character tab

The Character tab should aggregate appearances across games:

- unlocked/locked/dlc/modded/unknown per game
- no cross-game unlock injection by default
- save parsing is read-only and opt-in

## Mod integration (QuickBMS)

For games requiring extraction:

- Use user-provided QuickBMS + TT Games BMS script.
- Extract to workspace.
- Apply mods in workspace.
- Reimport only when adapter marks it safe.
- Keep original files untouched and back up before writes.
