import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "../ui/server.js";

async function listen(server: ReturnType<typeof createServer>) {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("No address");
  return { server, port: addr.port };
}

test("settings API loads defaults and saves updates", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lego-settings-api-"));
  const settingsPath = path.join(dir, "settings.json");
  const { server, port } = await listen(createServer({ settingsPath }));
  try {
    const base = `http://127.0.0.1:${port}`;
    const get1 = await fetch(`${base}/api/settings`);
    assert.equal(get1.status, 200);
    const j1 = await get1.json() as any;
    assert.equal(j1.settings.redirectOwnedToInstall, true);

    const put = await fetch(`${base}/api/settings`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ redirectOwnedToInstall: false })
    });
    assert.equal(put.status, 200);
    const j2 = await put.json() as any;
    assert.equal(j2.settings.redirectOwnedToInstall, false);

    const get2 = await fetch(`${base}/api/settings`);
    const j3 = await get2.json() as any;
    assert.equal(j3.settings.redirectOwnedToInstall, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
