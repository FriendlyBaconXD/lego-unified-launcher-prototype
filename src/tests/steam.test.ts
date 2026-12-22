import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SteamIntegration } from "../integrations/steam.js";
import { pickPrimaryAction } from "../integrations/index.js";
import type { GameManifest } from "../core/types.js";

function mkdtemp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "lego-steam-test-"));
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

test("Steam: installed game detected from appmanifest", async () => {
  const root = mkdtemp();
  try {
    write(
      path.join(root, "steamapps", "libraryfolders.vdf"),
      `"libraryfolders"
{
  "0"
  {
    "path" "${root.replace(/\\/g, "\\\\")}"
    "apps"
    {
      "313690" "123"
    }
  }
}`
    );
    write(
      path.join(root, "steamapps", "appmanifest_313690.acf"),
      `"AppState"
{
  "appid" "313690"
  "name" "LEGO Batman 3: Beyond Gotham"
  "installdir" "LEGO Batman 3"
  "StateFlags" "4"
}`
    );

    const steam = new SteamIntegration({ steamRoot: root });
    const results = await steam.detectGames([manifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "installed");
    assert.equal(results[0].platform, "steam");
    assert.match(results[0].installPath ?? "", /LEGO Batman 3/);
    const action = pickPrimaryAction(results[0]);
    assert.equal(action.label, "Play");
    assert.equal(action.url, "steam://rungameid/313690");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Steam: owned-but-not-installed redirects to install flow", async () => {
  const root = mkdtemp();
  try {
    // App is listed in libraryfolders (owned/associated) but no appmanifest installed.
    write(
      path.join(root, "steamapps", "libraryfolders.vdf"),
      `"libraryfolders"
{
  "0"
  {
    "path" "${root.replace(/\\/g, "\\\\")}"
    "apps"
    {
      "313690" "123"
    }
  }
}`
    );
    // No appmanifest_313690.acf

    const steam = new SteamIntegration({ steamRoot: root });
    const results = await steam.detectGames([manifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "owned-not-installed");
    const action = pickPrimaryAction(results[0]);
    // Required behavior: redirect to platform install flow.
    assert.equal(action.label, "Install");
    assert.equal(action.url, "steam://install/313690");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Steam: app not owned/installed in known libraries returns not-owned", async () => {
  const root = mkdtemp();
  try {
    write(
      path.join(root, "steamapps", "libraryfolders.vdf"),
      `"libraryfolders"
{
  "0"
  {
    "path" "${root.replace(/\\/g, "\\\\")}"
    "apps"
    {
      "999999" "123"
    }
  }
}`
    );

    const steam = new SteamIntegration({ steamRoot: root });
    const results = await steam.detectGames([manifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "not-owned");
    const action = pickPrimaryAction(results[0]);
    assert.equal(action.label, "Open Store");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Steam: missing Steam root returns unknown without crashing", async () => {
  const steam = new SteamIntegration({ steamRoot: "Z:\\definitely-not-a-real-steam-root" });
  const results = await steam.detectGames([manifest]);
  assert.equal(results.length, 1);
  assert.equal(results[0].state, "unknown");
  assert.match(results[0].details ?? "", /not detected/i);
  // Should still provide install redirect URL.
  assert.equal(results[0].installUrl, "steam://install/313690");
});

test("Steam: malformed libraryfolders.vdf falls back gracefully", async () => {
  const root = mkdtemp();
  try {
    write(path.join(root, "steamapps", "libraryfolders.vdf"), "{ this is not valid vdf ");
    // But also include an installed manifest in root library; root is always added.
    write(
      path.join(root, "steamapps", "appmanifest_313690.acf"),
      `"AppState" { "appid" "313690" "name" "LEGO Batman 3" "installdir" "LEGO Batman 3" "StateFlags" "4" }`
    );

    const steam = new SteamIntegration({ steamRoot: root });
    const results = await steam.detectGames([manifest]);
    assert.equal(results.length, 1);
    // Root library is still scanned for manifests.
    assert.equal(results[0].state, "installed");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Steam: old-format libraryfolders entries are recognized", async () => {
  const root = mkdtemp();
  const lib2 = mkdtemp();
  try {
    write(
      path.join(root, "steamapps", "libraryfolders.vdf"),
      `"libraryfolders"
{
  "0" "${root.replace(/\\/g, "\\\\")}"
  "1" "${lib2.replace(/\\/g, "\\\\")}"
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
    assert.match(results[0].installPath ?? "", /LEGO Batman 3/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(lib2, { recursive: true, force: true });
  }
});
