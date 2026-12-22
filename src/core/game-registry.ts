import type { GameManifest } from "./types.js";

/**
 * Small starter manifest. IDs are placeholders where a real platform ID needs
 * to be confirmed before shipping detection.
 *
 * NOTE: Detection should use Steam/Epic/Xbox integrations and redirect users to
 * install through the platform when a game is owned but not installed.
 */
export const LEGO_GAMES: GameManifest[] = [
  {
    id: "lego-star-wars-tss",
    name: "LEGO Star Wars: The Skywalker Saga",
    series: "LEGO Star Wars",
    releaseYear: 2022,
    platformRefs: [
      { platform: "steam", platformId: "920210" },
      { platform: "epic", platformId: "9a3c3c7e8f0d4d2a9f2f6f0b2f0f6c1a" }, // placeholder example
      { platform: "xbox", platformId: "9NQJ4KXK3W7L" } // placeholder example
    ],
    supportsMods: "planned"
  },
  {
    id: "lego-marvel-super-heroes",
    name: "LEGO Marvel Super Heroes",
    series: "LEGO Marvel",
    releaseYear: 2013,
    platformRefs: [
      { platform: "steam", platformId: "249130" }
    ],
    supportsMods: "planned"
  },
  {
    id: "lego-batman-3",
    name: "LEGO Batman 3: Beyond Gotham",
    series: "LEGO Batman",
    releaseYear: 2014,
    platformRefs: [
      { platform: "steam", platformId: "313690" }
    ],
    supportsMods: "planned"
  },
  {
    id: "lego-dc-super-villains",
    name: "LEGO DC Super-Villains",
    series: "LEGO DC",
    releaseYear: 2018,
    platformRefs: [
      { platform: "steam", platformId: "829110" }
    ],
    supportsMods: "planned"
  }
];
