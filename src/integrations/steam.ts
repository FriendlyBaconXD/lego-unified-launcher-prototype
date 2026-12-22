import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { getObject, getString, parseVdf, type VdfObject } from "../core/vdf.js";
import type { DetectionResult, GameManifest, PlatformGameRef, PlatformIntegration } from "../core/types.js";

interface SteamLibrary {
  path: string;
  appIds: Set<string>;
}

interface InstalledApp {
  appId: string;
  name?: string;
  installDir?: string;
  libraryPath: string;
}

/**
 * Steam integration.
 *
 * Detection strategy (local, no credentials required):
 * - Locate Steam install dir (Windows registry / common paths).
 * - Read steamapps/libraryfolders.vdf to find library folders and known app IDs.
 * - Read appmanifest_*.acf in each library to confirm installed apps.
 *
 * State mapping:
 * - appmanifest present => installed
 * - app ID listed in libraryfolders but no appmanifest => owned-not-installed
 * - otherwise => unknown (we cannot prove ownership without Steam API)
 *
 * Required behavior: when owned-not-installed, return installUrl (steam://install/<appid>)
 * so the launcher can redirect the user to Steam's install flow.
 */
export interface SteamIntegrationOptions {
  /** Override Steam root path (for tests/fixtures). */
  steamRoot?: string;
}

export class SteamIntegration implements PlatformIntegration {
  readonly platform = "steam" as const;
  private readonly steamRootOverride?: string;

  constructor(options: SteamIntegrationOptions = {}) {
    this.steamRootOverride = options.steamRoot;
  }

  async detectGames(manifests: GameManifest[]): Promise<DetectionResult[]> {
    const libraries = this.discoverLibraries();
    const installed = this.discoverInstalledApps(libraries);
    const knownInLibrary = new Set<string>();
    for (const lib of libraries) {
      for (const appId of lib.appIds) knownInLibrary.add(appId);
    }

    const results: DetectionResult[] = [];
    for (const game of manifests) {
      const refs = game.platformRefs.filter((r) => r.platform === "steam");
      for (const ref of refs) {
        if (ref.verified === false) {
          results.push({
            gameId: game.id,
            platform: "steam",
            platformId: ref.platformId,
            state: "unknown",
            storeUrl: this.getStoreUrl(ref),
            details: "Unverified Steam app ID. Replace with a verified Steam appid before enabling detection."
          });
          continue;
        }
        const installedApp = installed.get(ref.platformId);
        if (installedApp) {
          results.push({
            gameId: game.id,
            platform: "steam",
            platformId: ref.platformId,
            state: "installed",
            installPath: installedApp.installDir
              ? path.join(installedApp.libraryPath, "steamapps", "common", installedApp.installDir)
              : path.join(installedApp.libraryPath, "steamapps", "common"),
            launchUrl: this.getLaunchUrl(ref),
            installUrl: this.getInstallUrl(ref),
            storeUrl: this.getStoreUrl(ref),
            details: `Found appmanifest in ${installedApp.libraryPath}`
          });
          continue;
        }

        if (knownInLibrary.has(ref.platformId)) {
          results.push({
            gameId: game.id,
            platform: "steam",
            platformId: ref.platformId,
            state: "owned-not-installed",
            launchUrl: this.getLaunchUrl(ref),
            installUrl: this.getInstallUrl(ref),
            storeUrl: this.getStoreUrl(ref),
            details: "App ID present in Steam libraryfolders; redirect to Steam install flow."
          });
          continue;
        }

        results.push({
          gameId: game.id,
          platform: "steam",
          platformId: ref.platformId,
          state: libraries.length > 0 ? "not-owned" : "unknown",
          launchUrl: this.getLaunchUrl(ref),
          installUrl: this.getInstallUrl(ref),
          storeUrl: this.getStoreUrl(ref),
          details:
            libraries.length > 0
              ? "Steam libraries found, but app was not detected as owned/installed."
              : "Steam installation not detected on this machine."
        });
      }
    }

    return results;
  }

  getInstallUrl(ref: PlatformGameRef): string {
    // Required behavior: redirect owned-but-not-installed games to Steam install flow.
    return `steam://install/${encodeURIComponent(ref.platformId)}`;
  }

  getLaunchUrl(ref: PlatformGameRef): string {
    return `steam://rungameid/${encodeURIComponent(ref.platformId)}`;
  }

  getStoreUrl(ref: PlatformGameRef): string {
    return `https://store.steampowered.com/app/${encodeURIComponent(ref.platformId)}`;
  }

  discoverLibraries(): SteamLibrary[] {
    const steamRoot = this.findSteamRoot();
    if (!steamRoot) return [];

    const libraries: SteamLibrary[] = [];
    const seen = new Set<string>();
    const addLibrary = (libPath: string, appIds?: Set<string>) => {
      const normalized = path.resolve(libPath);
      const key = normalized.toLowerCase();
      if (!fs.existsSync(normalized)) return;
      const existing = libraries.find((l) => l.path.toLowerCase() === key);
      if (existing) {
        if (appIds) {
          for (const id of appIds) existing.appIds.add(id);
        }
        return;
      }
      seen.add(key);
      libraries.push({ path: normalized, appIds: appIds ?? new Set<string>() });
    };

    // Steam install root is always a library.
    addLibrary(steamRoot);

    const vdfPaths = [
      path.join(steamRoot, "steamapps", "libraryfolders.vdf"),
      path.join(steamRoot, "config", "libraryfolders.vdf")
    ];

    for (const vdfPath of vdfPaths) {
      const content = this.readFileSafe(vdfPath);
      if (!content) continue;
      try {
        const parsed = parseVdf(content);
        const root = getObject(parsed, "libraryfolders") ?? parsed;
        for (const [key, value] of Object.entries(root)) {
          // Old format: "1" "D:\\SteamLibrary"
          if (typeof value === "string") {
            if (/^\d+$/.test(key)) addLibrary(value);
            continue;
          }
          if (!value || typeof value !== "object") continue;

          // New format: "1" { "path" "D:\\SteamLibrary" "apps" { "920210" "..." } }
          const libPath = getString(value, "path") ?? (path.isAbsolute(key) ? key : undefined);
          const appsObj = getObject(value, "apps");
          const appIds = new Set<string>();
          if (appsObj) {
            for (const appId of Object.keys(appsObj)) {
              if (/^\d+$/.test(appId)) appIds.add(appId);
            }
          }
          // Some formats store mounted apps under "mounted" or include nested maps; be tolerant.
          if (libPath) addLibrary(libPath, appIds);
        }
      } catch {
        // Ignore malformed VDF and keep any libraries already discovered.
      }
    }

    return libraries;
  }

  discoverInstalledApps(libraries: SteamLibrary[]): Map<string, InstalledApp> {
    const installed = new Map<string, InstalledApp>();
    for (const lib of libraries) {
      const steamapps = path.join(lib.path, "steamapps");
      let entries: string[] = [];
      try {
        entries = fs.readdirSync(steamapps);
      } catch {
        continue;
      }
      for (const entry of entries) {
        const match = /^appmanifest_(\d+)\.acf$/i.exec(entry);
        if (!match) continue;
        const appId = match[1];
        const fullPath = path.join(steamapps, entry);
        const content = this.readFileSafe(fullPath);
        if (!content) {
          installed.set(appId, { appId, libraryPath: lib.path });
          continue;
        }
        try {
          const parsed = parseVdf(content);
          const state = getObject(parsed, "AppState") ?? parsed;
          const name = getString(state, "name");
          const installDir = getString(state, "installdir");
          const stateFlags = getString(state, "StateFlags");
          // StateFlags "4" means fully installed; other flags can mean updating/staged.
          // If we have an install dir or a manifest at all, treat as installed for launcher purposes.
          if (installDir || stateFlags === "4" || name || appId) {
            installed.set(appId, { appId, name, installDir, libraryPath: lib.path });
          }
        } catch {
          // If manifest exists but can't be parsed, assume installed to avoid false negatives.
          installed.set(appId, { appId, libraryPath: lib.path });
        }
      }
    }
    return installed;
  }

  findSteamRoot(): string | undefined {
    if (this.steamRootOverride) {
      return fs.existsSync(this.steamRootOverride) ? this.steamRootOverride : undefined;
    }
    const envCandidates = [
      process.env.STEAM_PATH,
      process.env.STEAMROOT,
      process.env["ProgramFiles(x86)"]
        ? path.join(process.env["ProgramFiles(x86)"], "Steam")
        : undefined,
      process.env.ProgramFiles ? path.join(process.env.ProgramFiles, "Steam") : undefined
    ].filter((v): v is string => !!v);

    for (const candidate of envCandidates) {
      if (fs.existsSync(candidate)) return candidate;
    }

    // Windows registry lookup.
    if (process.platform === "win32") {
      for (const key of [
        "HKCU\\Software\\Valve\\Steam",
        "HKLM\\Software\\WOW6432Node\\Valve\\Steam",
        "HKLM\\Software\\Valve\\Steam"
      ]) {
        const value = this.readRegistryValue(key, "SteamPath") ?? this.readRegistryValue(key, "InstallPath");
        if (value && fs.existsSync(value)) return value;
      }
    }

    return undefined;
  }

  private readRegistryValue(key: string, name: string): string | undefined {
    try {
      const output = execSync(`reg query "${key}" /v ${name}`, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 3000
      });
      // Example line: "    SteamPath    REG_SZ    C:\Program Files (x86)\Steam"
      const match = output.match(new RegExp(`\\b${name}\\b\\s+REG_\\w+\\s+(.+)`, "i"));
      if (!match) return undefined;
      return match[1].trim().replace(/\//g, "\\");
    } catch {
      return undefined;
    }
  }

  private readFileSafe(filePath: string): string | undefined {
    try {
      return fs.readFileSync(filePath, "utf8");
    } catch {
      return undefined;
    }
  }
}
