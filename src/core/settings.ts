import fs from "node:fs";
import path from "node:path";

export interface LauncherSettings {
  preferPlatformOrder: Array<"steam" | "epic" | "xbox">;
  redirectOwnedToInstall: boolean;
  blockUnverifiedIds: boolean;
  showUnknownAsLocate: boolean;
}

export const DEFAULT_SETTINGS: LauncherSettings = {
  preferPlatformOrder: ["steam", "epic", "xbox"],
  redirectOwnedToInstall: true,
  blockUnverifiedIds: true,
  showUnknownAsLocate: true
};

export function getDefaultSettings(): LauncherSettings {
  return { ...DEFAULT_SETTINGS, preferPlatformOrder: [...DEFAULT_SETTINGS.preferPlatformOrder] };
}

export function sanitizeSettings(input: Partial<LauncherSettings> | null | undefined): LauncherSettings {
  const base = getDefaultSettings();
  if (!input) return base;
  if (Array.isArray(input.preferPlatformOrder)) {
    const allowed = new Set(["steam", "epic", "xbox"] as const);
    const filtered = input.preferPlatformOrder.filter((p): p is "steam" | "epic" | "xbox" => allowed.has(p as any));
    if (filtered.length) base.preferPlatformOrder = [...new Set(filtered)];
  }
  if (typeof input.redirectOwnedToInstall === "boolean") base.redirectOwnedToInstall = input.redirectOwnedToInstall;
  if (typeof input.blockUnverifiedIds === "boolean") base.blockUnverifiedIds = input.blockUnverifiedIds;
  if (typeof input.showUnknownAsLocate === "boolean") base.showUnknownAsLocate = input.showUnknownAsLocate;
  return base;
}

export function loadSettings(filePath: string): LauncherSettings {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return sanitizeSettings(JSON.parse(raw) as Partial<LauncherSettings>);
  } catch {
    return getDefaultSettings();
  }
}

export function saveSettings(filePath: string, settings: Partial<LauncherSettings>): LauncherSettings {
  const sanitized = sanitizeSettings(settings);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(sanitized, null, 2) + "\n", "utf8");
  return sanitized;
}
