import type { GameConfig, GameSummary } from '@/types/games';
import { dayKeyFromDate } from '@/utils/days';
import { DIFFICULTIES } from '@/utils/sudoku';

import { newGameId, newGameSummary } from './state';

// solved games on most days with one timeout so the strip shows both marks
const SAMPLE_PLAN = ['solved', 'solved', 'timeout', 'solved', 'solved', 'solved'] as const;

export function buildSampleHistory(defaults: GameConfig) {
  const games: Record<string, GameSummary> = {};
  SAMPLE_PLAN.forEach((ending, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (index + 1));
    const id = newGameId() + index;
    const config = { ...defaults, difficulty: DIFFICULTIES[index % DIFFICULTIES.length] };
    const game = newGameSummary(id, config, dayKeyFromDate(date), date.getTime());
    games[id] = {
      ...game,
      elapsedMs: ending === 'timeout' ? 15 * 60 * 1000 : (4 + index * 2) * 60 * 1000,
      grid: ending === 'solved' ? game.solution : game.puzzle,
      mistakes: index % 3,
      result: ending,
      status: 'finished',
      termination: ending,
    };
  });
  return games;
}
