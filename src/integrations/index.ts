import type { DetectionResult, GameManifest, PlatformIntegration } from "../core/types.js";
import { SteamIntegration } from "./steam.js";
import { EpicIntegration } from "./epic.js";
import { XboxIntegration } from "./xbox.js";

export function createDefaultIntegrations(): PlatformIntegration[] {
  return [new SteamIntegration(), new EpicIntegration(), new XboxIntegration()];
}

export async function detectAllGames(
  manifests: GameManifest[],
  integrations: PlatformIntegration[] = createDefaultIntegrations()
): Promise<DetectionResult[]> {
  const batches = await Promise.all(
    integrations.map(async (integration) => {
      try {
        return await integration.detectGames(manifests);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        // Fail isolated per integration so one broken platform doesn't block others.
        return manifests.flatMap((game) =>
          game.platformRefs
            .filter((ref) => ref.platform === integration.platform)
            .map((ref) => ({
              gameId: game.id,
              platform: integration.platform,
              platformId: ref.platformId,
              state: "unknown" as const,
              installUrl: integration.getInstallUrl(ref),
              launchUrl: integration.getLaunchUrl(ref),
              details: `Detection error: ${message}`
            }))
        );
      }
    })
  );
  return batches.flat();
}

export function pickPrimaryAction(result: DetectionResult): {
  label: string;
  url?: string;
} {
  switch (result.state) {
    case "installed":
      return { label: "Play", url: result.launchUrl };
    case "owned-not-installed":
      // Required behavior: redirect to install on the platform.
      return { label: "Install", url: result.installUrl };
    case "not-owned":
      return { label: "Open Store", url: result.storeUrl };
    case "unknown":
    default:
      return { label: "Locate / Check Platform", url: result.storeUrl ?? result.installUrl };
  }
}
