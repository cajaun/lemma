import { clearAllGames } from '@/services/game-storage';

import { buildSampleHistory } from '../sample-history';
import {
  EMPTY_LIBRARY,
  INITIAL_GAME_CONFIG,
  clearMovesCache,
  libraryAtom,
  selectedGameIdAtom,
  store,
  updateGame,
  updateLibrary,
} from '../state';

import { createGame } from './lifecycle';

// dev builds can fill the history with sample games
export function seedSampleHistory() {
  if (!__DEV__) return;
  const games = buildSampleHistory(store.get(libraryAtom)?.defaults ?? INITIAL_GAME_CONFIG);
  updateLibrary(current => ({ ...current, games: { ...current.games, ...games } }));
}

// dev builds can wipe everything so the app looks freshly installed with today's game
export async function resetLibrary() {
  if (!__DEV__) return;
  await clearAllGames();
  clearMovesCache();
  store.set(selectedGameIdAtom, null);
  store.set(libraryAtom, EMPTY_LIBRARY);
  createGame();
}

// dev builds can solve the selected game to replay the celebration
export function simulateWin() {
  if (!__DEV__) return;
  const id = store.get(selectedGameIdAtom);
  if (!id) return;
  // the game passes through active first so the celebration sees a fresh win
  updateGame(id, game => ({ ...game, grid: game.puzzle, result: null, status: 'active', termination: null }));
  setTimeout(() => {
    updateGame(id, game => ({
      ...game,
      grid: game.solution,
      result: 'solved',
      status: 'finished',
      termination: 'solved',
    }));
  }, 60);
}
