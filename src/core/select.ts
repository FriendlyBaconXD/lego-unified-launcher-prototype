import type { DetectionResult, InstallState } from "./types.js";

const STATE_PRIORITY: Record<InstallState, number> = {
  installed: 4,
  "owned-not-installed": 3,
  unknown: 2,
  "not-owned": 1
};

export function pickPrimaryResult(results: DetectionResult[]): DetectionResult | undefined {
  if (results.length === 0) return undefined;
  return [...results].sort((a, b) => {
    const byState = STATE_PRIORITY[b.state] - STATE_PRIORITY[a.state];
    if (byState !== 0) return byState;
    // Stable tie-breaker: prefer steam, then epic, then xbox, then lexical.
    const platformOrder = { steam: 0, epic: 1, xbox: 2 } as const;
    return (platformOrder[a.platform] ?? 9) - (platformOrder[b.platform] ?? 9);
  })[0];
}

export function groupByGame(results: DetectionResult[]): Map<string, DetectionResult[]> {
  const map = new Map<string, DetectionResult[]>();
  for (const r of results) {
    const arr = map.get(r.gameId) ?? [];
    arr.push(r);
    map.set(r.gameId, arr);
  }
  return map;
}
