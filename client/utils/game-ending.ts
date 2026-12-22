import type { GameSummary } from '@/types/games';

// the app ends these games itself before the grid is full
const APP_ENDINGS = ['resignation', 'timeout'];

export function endedByApp(termination: string | null) {
  return termination !== null && APP_ENDINGS.includes(termination);
}

// a solved grid is a win and any other finish is a loss
export function humanOutcome(game: GameSummary | null): 'draw' | 'loss' | 'win' | null {
  if (!game || game.status !== 'finished') return null;
  if (game.result === 'solved' || game.result === 'duel-win') return 'win';
  return game.result === 'duel-draw' ? 'draw' : 'loss';
}

export type GameResult = { banner: string; ending: string; win: boolean };

// the result screen covers a solve while a timeout gets its own tray
export function resultOf(game: GameSummary | null): GameResult | null {
  // a finished duel always shows its score while a classic loss gets the tray instead
  if (game?.status === 'finished' && game.termination === 'duel') {
    const outcome = humanOutcome(game);
    return { banner: outcome === 'win' ? 'YOU WON' : outcome === 'draw' ? 'DRAW' : 'AI WON', ending: 'DUEL', win: outcome === 'win' };
  }
  if (humanOutcome(game) !== 'win') return null;
  return { banner: 'SOLVED', ending: 'SOLVED', win: true };
}
