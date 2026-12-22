import test from "node:test";
import assert from "node:assert/strict";
import { createServer, buildLibraryPayload } from "../ui/server.js";

async function listen(server: ReturnType<typeof createServer>) {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("No address");
  return { server, port: addr.port };
}

test("buildLibraryPayload returns games with detections and primary actions", async () => {
  const payload = await buildLibraryPayload();
  assert.ok(Array.isArray(payload.games));
  assert.ok(payload.games.length >= 4);
  assert.ok(payload.generatedAt);

  for (const game of payload.games) {
    assert.ok(game.name);
    assert.ok(Array.isArray(game.detections));
    for (const d of game.detections) {
      assert.ok(d.action?.label);
      // owned-but-not-installed must redirect to install
      if (d.state === "owned-not-installed") {
        assert.equal(d.action.label, "Install");
        assert.equal(d.action.url, d.installUrl);
      }
      if (d.state === "installed") {
        assert.equal(d.action.label, "Play");
      }
    }
  }
});

test("UI server serves health, detect API, and HTML interface", async () => {
  const { server, port } = await listen(createServer());
  try {
    const base = `http://127.0.0.1:${port}`;

    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true });

    const detect = await fetch(`${base}/api/detect`);
    assert.equal(detect.status, 200);
    const payload = await detect.json() as any;
    assert.ok(Array.isArray(payload.games));
    assert.ok(payload.games.some((g: any) => g.name.includes("Skywalker")));

    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /LEGO Unified Launcher/);
    assert.match(html, /data-tab="library"/);
    assert.match(html, /data-tab="characters"/);
    assert.match(html, /data-tab="mods"/);
    assert.match(html, /data-tab="settings"/);
    assert.match(html, /\/api\/detect/);
    assert.match(html, /owned but not installed/);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("UI server returns 404 for unknown routes", async () => {
  const { server, port } = await listen(createServer());
  try {
    const res = await fetch(`http://127.0.0.1:${port}/nope`);
    assert.equal(res.status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
