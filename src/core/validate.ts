import type { GameManifest, Platform, PlatformGameRef } from "./types.js";

export interface ValidationIssue {
  level: "error" | "warning";
  message: string;
}

const VALID_PLATFORMS: Platform[] = ["steam", "epic", "xbox"];

export function isPlaceholderPlatformId(ref: PlatformGameRef): boolean {
  const id = ref.platformId.trim().toLowerCase();
  if (!id) return true;
  // Known placeholder patterns used in prototype; real IDs should replace these.
  if (id.includes("placeholder")) return true;
  if (ref.platform === "epic" && /^[0-9a-f]{32}$/i.test(id)) {
    // Looks like a hex id but may still be placeholder; flag only known sample.
    return id === "9a3c3c7e8f0d4d2a9f2f6f0b2f0f6c1a";
  }
  if (ref.platform === "xbox" && id === "9nqj4kxk3w7l") return true; // sample placeholder
  return false;
}

export function validateManifest(manifest: GameManifest): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!manifest.id.trim()) issues.push({ level: "error", message: "Manifest id is empty" });
  if (!manifest.name.trim()) issues.push({ level: "error", message: `${manifest.id}: name is empty` });
  if (!Number.isInteger(manifest.releaseYear) || manifest.releaseYear < 2005 || manifest.releaseYear > 2100) {
    issues.push({ level: "error", message: `${manifest.id}: invalid releaseYear` });
  }
  if (manifest.platformRefs.length === 0) {
    issues.push({ level: "error", message: `${manifest.id}: no platform refs` });
  }

  const seen = new Set<string>();
  for (const ref of manifest.platformRefs) {
    if (!VALID_PLATFORMS.includes(ref.platform)) {
      issues.push({ level: "error", message: `${manifest.id}: invalid platform ${String(ref.platform)}` });
    }
    if (!ref.platformId.trim()) {
      issues.push({ level: "error", message: `${manifest.id}: empty platformId for ${ref.platform}` });
    }
    const key = `${ref.platform}:${ref.platformId.toLowerCase()}`;
    if (seen.has(key)) {
      issues.push({ level: "error", message: `${manifest.id}: duplicate platform ref ${key}` });
    }
    seen.add(key);

    if (isPlaceholderPlatformId(ref)) {
      issues.push({
        level: "warning",
        message: `${manifest.id}: ${ref.platform} platformId looks like a placeholder (${ref.platformId})`
      });
    }

    if (ref.platform === "steam" && !/^\d+$/.test(ref.platformId)) {
      issues.push({ level: "error", message: `${manifest.id}: steam appid must be numeric` });
    }
  }

  return issues;
}

export function validateManifests(manifests: GameManifest[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seenIds = new Set<string>();
  for (const m of manifests) {
    if (seenIds.has(m.id)) issues.push({ level: "error", message: `Duplicate manifest id: ${m.id}` });
    seenIds.add(m.id);
    issues.push(...validateManifest(m));
  }
  return issues;
}
