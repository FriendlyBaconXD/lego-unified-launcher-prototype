import fs from "node:fs";
import path from "node:path";
import type { DetectionResult, GameManifest, PlatformGameRef, PlatformIntegration } from "../core/types.js";

interface EpicManifest {
  AppName?: string;
  CatalogItemId?: string;
  CatalogNamespace?: string;
  DisplayName?: string;
  InstallLocation?: string;
  InstallationGuid?: string;
}

/**
 * Epic Games integration.
 *
 * Real detection uses Epic Launcher manifest files (*.item JSON) from
 * ProgramData. Ownership detection may require Epic services; local manifests
 * tell us what is installed.
 *
 * Important: owned-but-not-installed titles must redirect to Epic install flow.
 */
export interface EpicIntegrationOptions {
  /** Override Epic manifest directory (for tests/fixtures). */
  manifestDir?: string;
}

export class EpicIntegration implements PlatformIntegration {
  readonly platform = "epic" as const;
  private readonly manifestDirOverride?: string;

  constructor(options: EpicIntegrationOptions = {}) {
    this.manifestDirOverride = options.manifestDir;
  }

  async detectGames(manifests: GameManifest[]): Promise<DetectionResult[]> {
    const installed = this.discoverInstalledManifests();
    const results: DetectionResult[] = [];

    for (const game of manifests) {
      const refs = game.platformRefs.filter((r) => r.platform === "epic");
      for (const ref of refs) {
        if (ref.verified === false) {
          results.push({
            gameId: game.id,
            platform: "epic",
            platformId: ref.platformId,
            state: "unknown",
            storeUrl: "https://store.epicgames.com/",
            details:
              "Unverified Epic product ID. Replace with a verified Epic catalog/app ID before enabling install/launch detection."
          });
          continue;
        }

        const manifest = installed.get(ref.platformId.toLowerCase());
        if (manifest) {
          results.push({
            gameId: game.id,
            platform: "epic",
            platformId: ref.platformId,
            state: "installed",
            installPath: manifest.InstallLocation,
            launchUrl: this.getLaunchUrl(ref),
            installUrl: this.getInstallUrl(ref),
            details: `Found Epic manifest for ${manifest.DisplayName ?? ref.platformId}`
          });
          continue;
        }

        results.push({
          gameId: game.id,
          platform: "epic",
          platformId: ref.platformId,
          state: "unknown",
          launchUrl: this.getLaunchUrl(ref),
          installUrl: this.getInstallUrl(ref),
          details:
            "No local Epic manifest found. Ownership may still exist; redirect to Epic for install/verify."
        });
      }
    }

    return results;
  }

  getInstallUrl(ref: PlatformGameRef): string {
    // Placeholder URI shape; real implementation should use verified Epic product IDs.
    return `com.epicgames.launcher://store/product/${encodeURIComponent(ref.platformId)}?action=install`;
  }

  getLaunchUrl(ref: PlatformGameRef): string {
    // Placeholder URI shape; real implementation should use the correct launch URL.
    return `com.epicgames.launcher://apps/${encodeURIComponent(ref.platformId)}?action=launch&silent=true`;
  }

  private discoverInstalledManifests(): Map<string, EpicManifest> {
    const map = new Map<string, EpicManifest>();
    const manifestDir = this.getManifestDir();
    if (!manifestDir || !fs.existsSync(manifestDir)) return map;

    let entries: string[] = [];
    try {
      entries = fs.readdirSync(manifestDir);
    } catch {
      return map;
    }

    for (const entry of entries) {
      if (!entry.toLowerCase().endsWith(".item")) continue;
      const fullPath = path.join(manifestDir, entry);
      try {
        const raw = fs.readFileSync(fullPath, "utf8");
        const parsed = JSON.parse(raw) as EpicManifest;
        const keys = [parsed.AppName, parsed.CatalogItemId, parsed.DisplayName]
          .filter((v): v is string => typeof v === "string" && v.length > 0)
          .map((v) => v.toLowerCase());
        for (const key of keys) map.set(key, parsed);
      } catch {
        // Ignore malformed manifests.
      }
    }

    return map;
  }

  private getManifestDir(): string | undefined {
    if (this.manifestDirOverride) return this.manifestDirOverride;
    const programData = process.env.ProgramData || "C:\\ProgramData";
    return path.join(programData, "Epic", "EpicGamesLauncher", "Data", "Manifests");
  }
}
