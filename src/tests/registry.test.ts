import test from "node:test";
import assert from "node:assert/strict";
import { LEGO_GAMES } from "../core/game-registry.js";
import { validateManifests, isPlaceholderPlatformId } from "../core/validate.js";
import { detectAllGames, pickPrimaryAction } from "../integrations/index.js";
import { pickPrimaryResult } from "../core/select.js";
import type { GameManifest } from "../core/types.js";

test("all registry manifests are structurally valid", () => {
  const issues = validateManifests(LEGO_GAMES);
  const errors = issues.filter((i) => i.level === "error");
  assert.deepEqual(errors, [], `Manifest validation errors:\n${errors.map((e) => e.message).join("\n")}`);
});

test("every registry platform ref produces a safe action and URL", async () => {
  // Use default integrations; this uses real local signals but must never throw.
  const results = await detectAllGames(LEGO_GAMES);
  const byKey = new Map<string, typeof results>();
  for (const r of results) {
    const key = `${r.gameId}:${r.platform}:${r.platformId}`;
    const arr = byKey.get(key) ?? [];
    arr.push(r);
    byKey.set(key, arr);
  }

  for (const game of LEGO_GAMES) {
    for (const ref of game.platformRefs) {
      const key = `${game.id}:${ref.platform}:${ref.platformId}`;
      const matches = byKey.get(key) ?? [];
      assert.equal(matches.length, 1, `Expected exactly one detection result for ${key}`);
      const result = matches[0];
      const action = pickPrimaryAction(result);
      assert.ok(action.label.length > 0, `Missing action label for ${key}`);
      // Key requirement: owned-but-not-installed must redirect to install.
      if (result.state === "owned-not-installed") {
        assert.equal(action.label, "Install");
        assert.ok(action.url, `Install redirect URL missing for ${key}`);
        assert.equal(action.url, result.installUrl);
      }
      if (result.state === "installed") {
        assert.equal(action.label, "Play");
        assert.ok(action.url);
      }
      // Every state should have some URL/action path.
      assert.ok(action.url, `Missing action URL for ${key} (${result.state})`);
    }
  }
});

test("placeholder platform IDs are explicitly flagged (Epic/Xbox sample IDs)", () => {
  const issues = validateManifests(LEGO_GAMES);
  const warnings = issues.filter((i) => i.level === "warning");
  // We expect the known sample Epic/Xbox IDs to be flagged until verified.
  assert.ok(warnings.some((w) => w.message.includes("epic") && w.message.includes("placeholder")));
  assert.ok(warnings.some((w) => w.message.includes("xbox") && w.message.includes("placeholder")));
  // Steam IDs in registry should be real numeric IDs (not flagged).
  assert.ok(!warnings.some((w) => w.message.includes("steam") && w.message.includes("placeholder")));
});

test("conflicting-state resolution prefers installed over owned-not-installed over unknown over not-owned", () => {
  const base = {
    gameId: "g",
    platform: "steam" as const,
    platformId: "1",
    installUrl: "steam://install/1",
    launchUrl: "steam://rungameid/1"
  };
  const picked = pickPrimaryResult([
    { ...base, state: "not-owned" },
    { ...base, state: "unknown" },
    { ...base, state: "owned-not-installed" },
    { ...base, state: "installed" }
  ]);
  assert.equal(picked?.state, "installed");

  const picked2 = pickPrimaryResult([
    { ...base, state: "not-owned" },
    { ...base, state: "unknown", platform: "xbox", platformId: "x" },
    { ...base, state: "owned-not-installed", platform: "epic", platformId: "e" }
  ]);
  assert.equal(picked2?.state, "owned-not-installed");
  assert.equal(picked2?.platform, "epic");
});

test("isPlaceholderPlatformId catches empty/known placeholders", () => {
  assert.equal(isPlaceholderPlatformId({ platform: "xbox", platformId: "9NQJ4KXK3W7L" }), true);
  assert.equal(isPlaceholderPlatformId({ platform: "steam", platformId: "313690" }), false);
  assert.equal(isPlaceholderPlatformId({ platform: "epic", platformId: "" }), true);
});
