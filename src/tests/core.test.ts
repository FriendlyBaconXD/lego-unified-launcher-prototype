import test from "node:test";
import assert from "node:assert/strict";
import { parseVdf, getObject, getString } from "../core/vdf.js";
import { pickPrimaryAction } from "../integrations/index.js";
import { SteamIntegration } from "../integrations/steam.js";
import { detectAllGames } from "../integrations/index.js";
import type { GameManifest, PlatformIntegration } from "../core/types.js";

test("parseVdf parses nested Steam libraryfolders format", () => {
  const input = `
"libraryfolders"
{
  "0"
  {
    "path" "C:\\\\Program Files (x86)\\\\Steam"
    "apps"
    {
      "920210" "123456"
      "249130" "654321"
    }
  }
}`;
  const parsed = parseVdf(input);
  const root = getObject(parsed, "libraryfolders");
  assert.ok(root);
  const lib0 = getObject(root, "0");
  assert.ok(lib0);
  assert.equal(getString(lib0, "path"), "C:\\Program Files (x86)\\Steam");
  const apps = getObject(lib0, "apps");
  assert.ok(apps);
  assert.equal(getString(apps, "920210"), "123456");
});

test("pickPrimaryAction redirects owned-but-not-installed to install URL", () => {
  const action = pickPrimaryAction({
    gameId: "lego-batman-3",
    platform: "steam",
    platformId: "313690",
    state: "owned-not-installed",
    installUrl: "steam://install/313690",
    launchUrl: "steam://rungameid/313690"
  });
  assert.equal(action.label, "Install");
  assert.equal(action.url, "steam://install/313690");
});

test("pickPrimaryAction uses Play for installed games", () => {
  const action = pickPrimaryAction({
    gameId: "lego-batman-3",
    platform: "steam",
    platformId: "313690",
    state: "installed",
    installUrl: "steam://install/313690",
    launchUrl: "steam://rungameid/313690"
  });
  assert.equal(action.label, "Play");
  assert.equal(action.url, "steam://rungameid/313690");
});

test("SteamIntegration builds install/launch URLs", () => {
  const steam = new SteamIntegration();
  const ref = { platform: "steam" as const, platformId: "920210" };
  assert.equal(steam.getInstallUrl(ref), "steam://install/920210");
  assert.equal(steam.getLaunchUrl(ref), "steam://rungameid/920210");
});

test("detectAllGames isolates failing integrations", async () => {
  const manifests: GameManifest[] = [
    {
      id: "test-game",
      name: "Test Game",
      series: "Test",
      releaseYear: 2024,
      platformRefs: [{ platform: "steam", platformId: "1" }],
      supportsMods: "unknown"
    }
  ];

  const bad: PlatformIntegration = {
    platform: "steam",
    async detectGames() {
      throw new Error("boom");
    },
    getInstallUrl: (ref) => `steam://install/${ref.platformId}`,
    getLaunchUrl: (ref) => `steam://rungameid/${ref.platformId}`
  };

  const results = await detectAllGames(manifests, [bad]);
  assert.equal(results.length, 1);
  assert.equal(results[0].state, "unknown");
  assert.match(results[0].details ?? "", /Detection error: boom/);
  assert.equal(results[0].installUrl, "steam://install/1");
});
