import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EpicIntegration } from "../integrations/epic.js";
import { XboxIntegration } from "../integrations/xbox.js";
import { pickPrimaryAction } from "../integrations/index.js";
import type { GameManifest } from "../core/types.js";

function mkdtemp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "lego-epic-test-"));
}

function write(filePath: string, content: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

const epicManifest: GameManifest = {
  id: "lego-star-wars-tss",
  name: "LEGO Star Wars: The Skywalker Saga",
  series: "LEGO Star Wars",
  releaseYear: 2022,
  platformRefs: [{ platform: "epic", platformId: "tss-epic-app" }],
  supportsMods: "planned"
};

test("Epic: installed manifest is detected", async () => {
  const dir = mkdtemp();
  try {
    write(
      path.join(dir, "game.item"),
      JSON.stringify({
        AppName: "tss-epic-app",
        DisplayName: "LEGO Star Wars: The Skywalker Saga",
        InstallLocation: "C:\\Games\\TSS"
      })
    );
    const epic = new EpicIntegration({ manifestDir: dir });
    const results = await epic.detectGames([epicManifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "installed");
    assert.equal(results[0].installPath, "C:\\Games\\TSS");
    assert.equal(pickPrimaryAction(results[0]).label, "Play");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Epic: missing manifest returns unknown with install redirect", async () => {
  const dir = mkdtemp();
  try {
    const epic = new EpicIntegration({ manifestDir: dir });
    const results = await epic.detectGames([epicManifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "unknown");
    assert.ok(results[0].installUrl?.includes("com.epicgames.launcher://"));
    // Unknown should still offer a platform action.
    const action = pickPrimaryAction(results[0]);
    assert.equal(action.label, "Locate / Check Platform");
    assert.ok(action.url);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Epic: malformed manifest files are ignored without crashing", async () => {
  const dir = mkdtemp();
  try {
    write(path.join(dir, "bad.item"), "{not json");
    const epic = new EpicIntegration({ manifestDir: dir });
    const results = await epic.detectGames([epicManifest]);
    assert.equal(results.length, 1);
    assert.equal(results[0].state, "unknown");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Xbox: returns unknown with Microsoft Store install redirect (no crash)", async () => {
  const xbox = new XboxIntegration();
  const manifest: GameManifest = {
    id: "lego-star-wars-tss",
    name: "LEGO Star Wars: The Skywalker Saga",
    series: "LEGO Star Wars",
    releaseYear: 2022,
    platformRefs: [{ platform: "xbox", platformId: "9NQJ4KXK3W7L" }],
    supportsMods: "planned"
  };
  const results = await xbox.detectGames([manifest]);
  assert.equal(results.length, 1);
  assert.equal(results[0].state, "unknown");
  assert.equal(results[0].installUrl, "ms-windows-store://pdp/?productid=9NQJ4KXK3W7L");
  assert.ok(results[0].storeUrl?.includes("xbox.com"));
});

test("pickPrimaryAction: not-owned opens store", () => {
  const action = pickPrimaryAction({
    gameId: "g",
    platform: "steam",
    platformId: "1",
    state: "not-owned",
    storeUrl: "https://store.steampowered.com/app/1"
  });
  assert.equal(action.label, "Open Store");
  assert.equal(action.url, "https://store.steampowered.com/app/1");
});
