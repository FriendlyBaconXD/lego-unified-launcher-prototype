import type { DetectionResult, GameManifest, PlatformGameRef, PlatformIntegration } from "../core/types.js";

/**
 * Steam integration (prototype).
 *
 * Real implementation should combine:
 * - Local Steam library discovery (libraryfolders.vdf + appmanifest_*.acf)
 * - Optional Steam Web API / user profile data for owned-but-not-installed titles
 *
 * Important: if a game is owned but not installed, return installUrl so the UI
 * can redirect the user to Steam's install flow.
 */
export class SteamIntegration implements PlatformIntegration {
  readonly platform = "steam" as const;

  async detectGames(manifests: GameManifest[]): Promise<DetectionResult[]> {
    const results: DetectionResult[] = [];

    for (const game of manifests) {
      const refs = game.platformRefs.filter((r) => r.platform === "steam");
      for (const ref of refs) {
        // Prototype placeholder: real code would inspect manifests and ownership.
        results.push({
          gameId: game.id,
          platform: "steam",
          platformId: ref.platformId,
          state: "unknown",
          launchUrl: this.getLaunchUrl(ref),
          installUrl: this.getInstallUrl(ref),
          storeUrl: `https://store.steampowered.com/app/${ref.platformId}`,
          details:
            "TODO: read Steam libraryfolders.vdf/appmanifest files; query ownership when available."
        });
      }
    }

    return results;
  }

  getInstallUrl(ref: PlatformGameRef): string {
    // Steam protocol opens the install prompt for the app.
    return `steam://install/${ref.platformId}`;
  }

  getLaunchUrl(ref: PlatformGameRef): string {
    return `steam://rungameid/${ref.platformId}`;
  }
}
