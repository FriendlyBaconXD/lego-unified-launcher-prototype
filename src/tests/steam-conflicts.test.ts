import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SteamIntegration } from "../integrations/steam.js";
import { pickPrimaryAction } from "../integrations/index.js";
import type { GameManifest } from "../core/types.js";

function mkdtemp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "lego-steam-conflict-"));
}
function write(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

const manifest: GameManifest = {
  id: "lego-batman-3",
  name: "LEGO Batman 3: Beyond Gotham",
  series: "LEGO Batman",
  releaseYear: 2014,
  platformRefs: [{ platform: "steam", platformId: "313690" }],
  supportsMods: "planned"
};

test("Steam: installed in secondary library is detected (multiple libraries)", async () => {
  const root = mkdtemp();
  const lib2 = mkdtemp();
  try {
    write(
      path.join(root, "steamapps", "libraryfolders.vdf"),
      `"libraryfolders"
{
  "0" { "path" "${root.replace(/\\/g, "\\\\")}" "apps" { } }
  "1" { "path" "${lib2.replace(/\\/g, "\\\\")}" "apps" { "313690" "999" } }
}`
    );
    write(
      path.join(lib2, "steamapps", "appmanifest_313690.acf"),
      `"AppState" { "appid" "313690" "name" "LEGO Batman 3" "installdir" "LEGO Batman 3" "StateFlags" "4" }`
    );

    const steam = new SteamIntegration({ steamRoot: root });
    const results = await steam.detectGames([manifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "installed");
    assert.equal(pickPrimaryAction(results[0]).label, "Play");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(lib2, { recursive: true, force: true });
  }
});

test("Steam: installed wins over owned-not-installed signal", async () => {
  const root = mkdtemp();
  try {
    // App is listed as owned in libraryfolders AND has an appmanifest.
    write(
      path.join(root, "steamapps", "libraryfolders.vdf"),
      `"libraryfolders"
{
  "0" { "path" "${root.replace(/\\/g, "\\\\")}" "apps" { "313690" "999" } }
}`
    );
    write(
      path.join(root, "steamapps", "appmanifest_313690.acf"),
      `"AppState" { "appid" "313690" "name" "LEGO Batman 3" "installdir" "LEGO Batman 3" "StateFlags" "4" }`
    );

    const steam = new SteamIntegration({ steamRoot: root });
    const results = await steam.detectGames([manifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "installed");
    assert.equal(pickPrimaryAction(results[0]).label, "Play");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Steam: duplicate library entries do not produce duplicate results", async () => {
  const root = mkdtemp();
  try {
    // Same library listed twice (old+new format noise) should not duplicate.
    write(
      path.join(root, "steamapps", "libraryfolders.vdf"),
      `"libraryfolders"
{
  "0" { "path" "${root.replace(/\\/g, "\\\\")}" "apps" { "313690" "999" } }
  "1" "${root.replace(/\\/g, "\\\\")}"
}`
    );

    const steam = new SteamIntegration({ steamRoot: root });
    const results = await steam.detectGames([manifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "owned-not-installed");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
