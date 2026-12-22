# LEGO Unified Launcher

Unified desktop-style launcher (local web UI + Node core) for TT Games LEGO titles. It brings supported games into one library with platform-aware detection, shared settings foundations, character tracking foundations, and mod workflow planning.

> Status: **active development** (moved out of prototype). Core detection/UI are working and tested; platform coverage and game adapters are being expanded.

## Key product rule

**Game detection is driven by Steam, Epic, and Xbox integrations.**

- Detect whether a supported LEGO game is in the user's Steam/Epic/Xbox library.
- If the game is **owned but not installed**, show status and **redirect the user to install it** through the appropriate platform (Steam/Epic/Xbox).
- If the game is installed, provide the platform launch action.
- If ownership/install state cannot be confirmed, show a safe store/locate fallback.
- Do **not** bypass platform ownership, DRM, or authentication.
- Do **not** emit fake install/launch redirects for unverified platform IDs.

## Features (current)

- Unified game registry/manifest for supported TT Games LEGO titles
- Steam local detection (registry + `libraryfolders.vdf` + `appmanifest_*.acf`)
- Epic local manifest detection (`.item` manifests)
- Xbox integration scaffold with safe fallback (unverified IDs blocked)
- Normalized states: `installed`, `owned-not-installed`, `not-owned`, `unknown`
- Deterministic primary-action selection across platforms
- Local web interface: Library / Characters / Mods / Settings
- API-backed UI (`/api/health`, `/api/detect`)
- Automated tests for parsing, detection, conflict resolution, validation, and UI server

## Run

```bash
npm install
npm test
npm run detect   # CLI detection output
npm run dev      # local UI at http://127.0.0.1:4173
```

## Development

```bash
npm run check    # typecheck
npm run build    # compile TS + copy UI assets
npm test         # build + node --test
```

Project layout:

```text
src/
  core/          # types, registry, validation, selection, VDF parsing
  integrations/  # Steam/Epic/Xbox detection adapters
  ui/            # local server + web interface
  demo/          # CLI detection entry
  tests/         # automated tests (node:test)
scripts/         # build helpers
docs/            # architecture notes
```

## Mod workflow (planned/in progress)

For titles that require extraction, adapters will orchestrate user-provided QuickBMS + TT Games `.bms` scripts:

1. Detect game/version.
2. Extract to a separate mod workspace (never overwrite originals by default).
3. Apply enabled mods.
4. Reimport/build modded copy only when the game adapter supports it safely.
5. Launch vanilla or modded profile.

## Safety/legal

- Users must own and install games through official platforms.
- No DRM bypass, no asset redistribution.
- Mods/scripts/DLLs should be treated as untrusted.
- Unverified store/product IDs are blocked from install/launch redirects until verified.
