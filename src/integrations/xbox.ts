import type { DetectionResult, GameManifest, PlatformGameRef, PlatformIntegration } from "../core/types.js";

/**
 * Xbox / Microsoft Store integration (prototype).
 *
 * Real implementation may combine:
 * - Installed package detection (Get-AppxPackage / GamingServices)
 * - Xbox app / Microsoft Store deep links
 * - Official entitlement APIs where available and permitted
 *
 * Important: owned-but-not-installed titles must redirect to Xbox/Microsoft Store install flow.
 */
export class XboxIntegration implements PlatformIntegration {
  readonly platform = "xbox" as const;

  async detectGames(manifests: GameManifest[]): Promise<DetectionResult[]> {
    const results: DetectionResult[] = [];

    for (const game of manifests) {
      const refs = game.platformRefs.filter((r) => r.platform === "xbox");
      for (const ref of refs) {
        if (ref.verified === false) {
          results.push({
            gameId: game.id,
            platform: "xbox",
            platformId: ref.platformId,
            state: "unknown",
            storeUrl: "https://www.xbox.com/games/store/",
            details:
              "Unverified Xbox product ID. Replace with a verified Microsoft Store product ID before enabling install/launch detection."
          });
          continue;
        }

        results.push({
          gameId: game.id,
          platform: "xbox",
          platformId: ref.platformId,
          state: "unknown",
          launchUrl: this.getLaunchUrl(ref),
          installUrl: this.getInstallUrl(ref),
          storeUrl: `https://www.xbox.com/games/store/${encodeURIComponent(ref.platformId)}`,
          details:
            "TODO: detect installed Xbox PC packages and redirect to Microsoft Store install when owned."
        });
      }
    }

    return results;
  }

  getInstallUrl(ref: PlatformGameRef): string {
    // Microsoft Store product install page.
    return `ms-windows-store://pdp/?productid=${ref.platformId}`;
  }

  getLaunchUrl(ref: PlatformGameRef): string {
    // Placeholder: real launch may require package family name / shell:AppsFolder target.
    return `ms-windows-store://pdp/?productid=${ref.platformId}`;
  }
}
