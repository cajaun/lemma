import type { GameConfig } from '@/types/games';

import { newGameSummary, updateGame, updateLibrary } from '../state';

export function updateGameConfig(id: string, changes: Partial<GameConfig>) {
  updateGame(id, game => ({ ...game, config: { ...game.config, ...changes } }));
}

export function setDefaults(changes: Partial<GameConfig>) {
  updateLibrary(current => ({ ...current, defaults: { ...current.defaults, ...changes } }));
}

// games nobody has played yet take the defaults chosen during setup
export function completeOnboarding() {
  updateLibrary(current => ({
    ...current,
    games: Object.fromEntries(
      Object.entries(current.games).map(([id, game]) => [
        id,
        game.moveCount === 0 ? { ...game, config: current.defaults } : game,
      ]),
    ),
    onboardingComplete: true,
  }));
}

// an untouched game takes a new puzzle that fits its new mode or difficulty
export function reconfigureGame(id: string, changes: Partial<GameConfig>) {
  updateGame(id, game => {
    const config = { ...game.config, ...changes };
    return { ...newGameSummary(game.id, config, game.dayKey, game.createdAt), elapsedMs: game.elapsedMs };
  });
}
