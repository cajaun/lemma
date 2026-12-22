import { useMemo } from 'react';

import { useAtomValue } from 'jotai';

import type { GameSummary } from '@/types/games';
import { humanOutcome } from '@/utils/game-ending';

import { libraryAtom } from './state';

export type PlayerStats = {
  cleanSolves: number;
  completedShare: number | null;
  hints: number;
  longestGame: number;
  losses: number;
  mistakes: number;
  movesPlayed: number;
  restarts: number;
  solveShare: number | null;
  solved: number;
  started: number;
  timeAverageMs: number | null;
  timeFastestMs: number | null;
  timePerMoveMs: number | null;
  timeTotalMs: number;
  undos: number;
};

const share = (part: number, whole: number) => (whole ? part / whole : null);
const sum = (games: GameSummary[], pick: (game: GameSummary) => number) =>
  games.reduce((total, game) => total + pick(game), 0);

function computePlayerStats(allGames: GameSummary[]): PlayerStats {
  const games = allGames.filter(game => game.moveCount > 0 || game.status === 'finished');
  const finished = games.filter(game => game.status === 'finished');
  const solved = finished.filter(game => humanOutcome(game) === 'win');
  const movesPlayed = sum(games, game => game.moveCount);
  const timeTotalMs = sum(games, game => game.elapsedMs);

  return {
    cleanSolves: solved.filter(game => game.mistakes === 0).length,
    completedShare: share(finished.length, games.length),
    hints: sum(games, game => game.hintsUsed ?? 0),
    longestGame: games.reduce((longest, game) => Math.max(longest, game.moveCount), 0),
    losses: finished.length - solved.length,
    mistakes: sum(games, game => game.mistakes),
    movesPlayed,
    restarts: sum(games, game => game.revision ?? 0),
    solveShare: share(solved.length, finished.length),
    solved: solved.length,
    started: games.length,
    timeAverageMs: solved.length ? sum(solved, game => game.elapsedMs) / solved.length : null,
    timeFastestMs: solved.length ? Math.min(...solved.map(game => game.elapsedMs)) : null,
    timePerMoveMs: movesPlayed ? timeTotalMs / movesPlayed : null,
    timeTotalMs,
    undos: sum(games, game => game.undoCount ?? 0),
  };
}

// player stats cover games with at least one entry
export function usePlayerStats() {
  const library = useAtomValue(libraryAtom);
  return useMemo(() => computePlayerStats(Object.values(library?.games ?? {})), [library]);
}
