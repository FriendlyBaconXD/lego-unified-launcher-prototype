import type { DetectionResult, GameManifest, PlatformGameRef, PlatformIntegration } from "../core/types.js";

/**
 * Epic Games integration (prototype).
 *
 * Real implementation should inspect Epic Launcher manifests (e.g. .item files)
 * and/or use official Epic services where permitted.
 *
 * Important: owned-but-not-installed titles must redirect to Epic install flow.
 */
export class EpicIntegration implements PlatformIntegration {
  readonly platform = "epic" as const;

  async detectGames(manifests: GameManifest[]): Promise<DetectionResult[]> {
    const results: DetectionResult[] = [];

    for (const game of manifests) {
      const refs = game.platformRefs.filter((r) => r.platform === "epic");
      for (const ref of refs) {
        results.push({
          gameId: game.id,
          platform: "epic",
          platformId: ref.platformId,
          state: "unknown",
          launchUrl: this.getLaunchUrl(ref),
          installUrl: this.getInstallUrl(ref),
          details:
            "TODO: read Epic manifests and map catalog/artifact IDs to installed/owned state."
        });
      }
    }

    return results;
  }

  getInstallUrl(ref: PlatformGameRef): string {
    // Placeholder URI shape; real implementation should use verified Epic launch/install URLs.
    return `com.epicgames.launcher://store/product/${ref.platformId}?action=install`;
  }

  getLaunchUrl(ref: PlatformGameRef): string {
    // Placeholder URI shape; real implementation should use the correct app/artifact launch URL.
    return `com.epicgames.launcher://apps/${ref.platformId}?action=launch&silent=true`;
  }
}
