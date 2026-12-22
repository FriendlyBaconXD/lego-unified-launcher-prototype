import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDefaultSettings, loadSettings, sanitizeSettings, saveSettings } from "../core/settings.js";

test("sanitizeSettings applies defaults and filters invalid values", () => {
  const s = sanitizeSettings({
    preferPlatformOrder: ["epic", "bad" as any, "steam", "epic"],
    redirectOwnedToInstall: false,
    blockUnverifiedIds: true,
    showUnknownAsLocate: false
  });
  assert.deepEqual(s.preferPlatformOrder, ["epic", "steam"]);
  assert.equal(s.redirectOwnedToInstall, false);
  assert.equal(s.blockUnverifiedIds, true);
  assert.equal(s.showUnknownAsLocate, false);
});

test("loadSettings returns defaults when file missing", () => {
  const s = loadSettings(path.join(os.tmpdir(), "nope-settings-123.json"));
  assert.deepEqual(s, getDefaultSettings());
});

test("saveSettings persists sanitized settings", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lego-settings-"));
  try {
    const file = path.join(dir, "settings.json");
    const saved = saveSettings(file, { redirectOwnedToInstall: false });
    assert.equal(saved.redirectOwnedToInstall, false);
    const loaded = loadSettings(file);
    assert.deepEqual(loaded, saved);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
