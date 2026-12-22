import test from "node:test";
import assert from "node:assert/strict";
import { SteamIntegration } from "../integrations/steam.js";
import { EpicIntegration } from "../integrations/epic.js";
import { XboxIntegration } from "../integrations/xbox.js";
import { pickPrimaryAction } from "../integrations/index.js";
import type { GameManifest } from "../core/types.js";

const manifest: GameManifest = {
  id: "g",
  name: "G",
  series: "S",
  releaseYear: 2020,
  platformRefs: [
    { platform: "steam", platformId: "1", verified: false },
    { platform: "epic", platformId: "e1", verified: false },
    { platform: "xbox", platformId: "x1", verified: false }
  ],
  supportsMods: "unknown"
};

test("unverified IDs do not produce fake install/launch redirects", async () => {
  const steam = new SteamIntegration({ steamRoot: "Z:\\nope" });
  const epic = new EpicIntegration({ manifestDir: "Z:\\nope" });
  const xbox = new XboxIntegration();

  const results = [
    ...(await steam.detectGames([manifest])),
    ...(await epic.detectGames([manifest])),
    ...(await xbox.detectGames([manifest]))
  ];

  assert.equal(results.length, 3);
  for (const r of results) {
    assert.equal(r.state, "unknown");
    assert.match(r.details ?? "", /Unverified/);
    assert.equal(r.installUrl, undefined);
    assert.equal(r.launchUrl, undefined);
    assert.ok(r.storeUrl, "should provide a safe store URL");
    const action = pickPrimaryAction(r);
    assert.equal(action.label, "Locate / Check Platform");
    assert.ok(action.url);
  }
});
