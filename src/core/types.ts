export type Platform = "steam" | "epic" | "xbox";

export type InstallState =
  | "installed"
  | "owned-not-installed"
  | "not-owned"
  | "unknown";

export interface PlatformGameRef {
  platform: Platform;
  /** Platform-native identifier (Steam appid, Epic catalog/app id, Xbox product/store id). */
  platformId: string;
  /** Optional human-readable name from the platform. */
  platformName?: string;
  /**
   * True when the platform ID has been verified against the official store/platform.
   * Placeholder IDs must not be treated as real detection targets.
   */
  verified?: boolean;
}

export interface GameManifest {
  id: string;
  name: string;
  series: string;
  releaseYear: number;
  /** Known platform IDs for detection. A game may exist on multiple platforms. */
  platformRefs: PlatformGameRef[];
  /** Optional platform deep link used when install/launch is needed. */
  storeUrl?: string;
  supportsMods: "planned" | "partial" | "unknown";
}

export interface DetectionResult {
  gameId: string;
  platform: Platform;
  platformId: string;
  state: InstallState;
  installPath?: string;
  /** Platform URI/command to launch the game when installed. */
  launchUrl?: string;
  /** Platform URI/command to install or open install flow when owned but not installed. */
  installUrl?: string;
  /** Store/product page when ownership is unknown or not owned. */
  storeUrl?: string;
  details?: string;
}

export interface PlatformIntegration {
  platform: Platform;
  /** Detect all known LEGO games for this platform. */
  detectGames(manifests: GameManifest[]): Promise<DetectionResult[]>;
  /** Build a platform-native install redirect for a known game. */
  getInstallUrl(ref: PlatformGameRef): string;
  /** Build a platform-native launch URL for an installed game. */
  getLaunchUrl(ref: PlatformGameRef): string;
}

export interface CharacterRecord {
  id: string;
  name: string;
  appearances: Array<{
    gameId: string;
    status: "unlocked" | "locked" | "dlc" | "modded" | "unknown" | "not-present";
    source?: "save" | "manual" | "mod";
  }>;
}
