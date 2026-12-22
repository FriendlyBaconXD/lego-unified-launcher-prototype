import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LEGO_GAMES } from "../core/game-registry.js";
import { detectAllGames, pickPrimaryAction } from "../integrations/index.js";
import { groupByGame, pickPrimaryResult } from "../core/select.js";
import { validateManifests } from "../core/validate.js";
import { getDefaultSettings, loadSettings, saveSettings } from "../core/settings.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    if (chunks.reduce((n, c) => n + c.length, 0) > 1_000_000) {
      throw new Error("Request body too large");
    }
  }
  if (chunks.length === 0) return null;
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return null;
  return JSON.parse(text);
}

function getUiHtmlPath(): string {
  // Works both from src/ui (ts) and dist/ui (built).
  const sibling = path.join(__dirname, "index.html");
  if (fs.existsSync(sibling)) return sibling;
  const srcPath = path.resolve(__dirname, "../../src/ui/index.html");
  return srcPath;
}

export async function buildLibraryPayload() {
  const results = await detectAllGames(LEGO_GAMES);
  const grouped = groupByGame(results);
  const games = LEGO_GAMES.map((game) => {
    const gameResults = grouped.get(game.id) ?? [];
    const primary = pickPrimaryResult(gameResults);
    return {
      ...game,
      detections: gameResults.map((r) => ({
        ...r,
        action: pickPrimaryAction(r)
      })),
      primary: primary
        ? { ...primary, action: pickPrimaryAction(primary) }
        : null
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    validation: validateManifests(LEGO_GAMES),
    games
  };
}

export interface ServerOptions {
  settingsPath?: string;
}

export function createServer(options: ServerOptions = {}) {
  const settingsPath =
    options.settingsPath ?? path.join(process.cwd(), ".lego-launcher", "settings.json");

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/health") {
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/detect") {
        const payload = await buildLibraryPayload();
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(payload));
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/settings") {
        const settings = loadSettings(settingsPath);
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ path: settingsPath, settings }));
        return;
      }

      if (req.method === "PUT" && url.pathname === "/api/settings") {
        const body = await readJsonBody(req);
        const saved = saveSettings(settingsPath, (body ?? {}) as any);
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ path: settingsPath, settings: saved }));
        return;
      }

      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
        const html = fs.readFileSync(getUiHtmlPath(), "utf8");
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Not found" }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      res.writeHead(500, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: message }));
    }
  });
}

export async function startServer(port = Number(process.env.PORT) || 4173) {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", () => resolve()));
  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  console.log(`LEGO Unified Launcher UI running at http://127.0.0.1:${actualPort}`);
  return { server, port: actualPort };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
