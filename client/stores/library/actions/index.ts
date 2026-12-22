import { createGame, deleteGame, ensureSelection, getMoves, hydrate, selectGame } from './lifecycle';
import {
  addElapsed,
  enterDigit,
  restartGame,
  restartSelectedGame,
  resignSelectedGame,
  revealHint,
  spendHint,
  timeOutGame,
  toggleNote,
  undoSelectedTurn,
} from './play';
import { completeOnboarding, reconfigureGame, setDefaults, updateGameConfig } from './settings';
import { prepareAiMove, resolveAiMove } from './duel';
import { resetLibrary, seedSampleHistory, simulateWin } from './dev';

export const gameActions = {
  addElapsed,
  completeOnboarding,
  createGame,
  deleteGame,
  ensureSelection,
  enterDigit,
  getMoves,
  hydrate,
  prepareAiMove,
  reconfigureGame,
  resetLibrary,
  resolveAiMove,
  resignSelectedGame,
  restartGame,
  restartSelectedGame,
  revealHint,
  seedSampleHistory,
  selectGame,
  simulateWin,
  setDefaults,
  spendHint,
  timeOutGame,
  toggleNote,
  undoSelectedTurn,
  updateGameConfig,
};
