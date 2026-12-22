# Contributing

## Development setup

1. Install Node.js 22+.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run checks:
   ```bash
   npm run check
   npm test
   ```
4. Start the local UI:
   ```bash
   npm run dev
   ```

## Guidelines

- Keep platform ownership/DRM boundaries intact. Do not add bypasses.
- Do not commit game assets or proprietary files.
- Only mark platform IDs as `verified: true` when confirmed against official platform/store data.
- Prefer per-game adapters for game-specific config/save/mod behavior.
- Add or update tests for behavior changes.

## Adding a game

1. Add a manifest entry in `src/core/game-registry.ts`.
2. Include platform refs (Steam/Epic/Xbox) with verified IDs where possible.
3. Run `npm test` and `npm run detect`.
4. Update docs if the game needs special adapter notes.
