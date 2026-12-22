import test from "node:test";
import assert from "node:assert/strict";
import { createDefaultIntegrations, detectAllGames } from "../integrations/index.js";
import { LEGO_GAMES } from "../core/game-registry.js";

test("default integrations can be constructed", () => {
  const integrations = createDefaultIntegrations();
  assert.deepEqual(integrations.map((i) => i.platform).sort(), ["epic", "steam", "xbox"]);
});

test("detectAllGames returns results for all platform refs without throwing", async () => {
  const results = await detectAllGames(LEGO_GAMES);
  // 4 steam refs + 1 epic + 1 xbox = 6
  assert.equal(results.length, 6);
  for (const r of results) {
    assert.ok(["installed", "owned-not-installed", "not-owned", "unknown"].includes(r.state));
    assert.ok(r.installUrl || r.launchUrl || r.storeUrl || r.details);
    // Every result must have an action URL or at least be safe.
  }
});

test("detectAllGames handles empty manifest list", async () => {
  const results = await detectAllGames([]);
  assert.deepEqual(results, []);
});
