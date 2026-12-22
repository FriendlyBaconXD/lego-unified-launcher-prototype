import { LEGO_GAMES } from "../core/game-registry.js";
import { detectAllGames, pickPrimaryAction } from "../integrations/index.js";

async function main() {
  const results = await detectAllGames(LEGO_GAMES);

  for (const result of results) {
    const game = LEGO_GAMES.find((g) => g.id === result.gameId);
    const action = pickPrimaryAction(result);
    console.log(
      [
        game?.name ?? result.gameId,
        `[${result.platform}]`,
        `state=${result.state}`,
        `action=${action.label}`,
        action.url ? `url=${action.url}` : ""
      ]
        .filter(Boolean)
        .join(" | ")
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
