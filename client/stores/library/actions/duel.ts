import type { DuelOutcome, GameSummary } from '@/types/games';
import { cleanGrid, duelResult, poolFor } from '@/utils/duel';
import { honestClaim, judge, parseCell } from '@/utils/referee';
import { setCell } from '@/utils/sudoku';

import { libraryAtom, store, updateGame } from '../state';

const gameOf = (id: string) => store.get(libraryAtom)?.games[id] ?? null;

// the AI plays its next prepared claim on a still empty cell and falls back to an honest single
export function prepareAiMove(id: string) {
  const game = gameOf(id);
  const duel = game?.duel;
  if (!game || !duel || game.status !== 'active' || duel.turn !== 'ai' || duel.pending) return;
  const pool = poolFor(game.puzzle);
  const index = pool.findIndex((move, i) => {
    if (duel.used.includes(i)) return false;
    try {
      return game.grid[parseCell(move.cell)] === '0';
    } catch {
      return false;
    }
  });
  let pending = null;
  if (index >= 0) {
    const move = pool[index];
    pending = { claim: { cell: move.cell, digit: move.digit, steps: move.steps }, id: `${Date.now()}`, source: move.source, staged: move.staged };
  } else {
    const claim = honestClaim(cleanGrid(game));
    // a claim on a cell the player filled wrongly cannot be placed so the AI skips it
    if (claim && game.grid[parseCell(claim.cell)] === '0') pending = { claim, id: `${Date.now()}`, source: 'solver', staged: null };
  }
  updateGame(id, current => {
    if (!current.duel) return current;
    if (!pending) {
      // the AI has no move it can prove so the turn comes back
      return { ...current, duel: { ...current.duel, last: null, turn: 'you' } };
    }
    return {
      ...current,
      duel: { ...current.duel, pending, used: index >= 0 ? [...current.duel.used, index] : current.duel.used },
    };
  });
}

// pass or challenge settles the claim and the turn goes back to the player
export function resolveAiMove(id: string, choice: 'pass' | 'challenge'): DuelOutcome | null {
  const game = gameOf(id);
  const duel = game?.duel;
  if (!game || !duel?.pending || game.status !== 'active') return null;
  const { claim } = duel.pending;
  const ruling = judge(cleanGrid(game), claim, game.solution);
  const holds = ruling.verdict === 'valid';
  const cell = parseCell(claim.cell);
  const placed = String(claim.digit) === game.solution[cell] && game.grid[cell] === '0';

  let youDelta = 0;
  let aiDelta = 0;
  if (choice === 'challenge') {
    if (holds) {
      aiDelta = 1;
      youDelta = -1;
    } else youDelta = 2;
  } else aiDelta = 1;

  const outcome: DuelOutcome = {
    aiDelta,
    choice,
    claim,
    detail: ruling.detail,
    failedStep: ruling.failedStep,
    id: duel.pending.id,
    placed,
    reason: ruling.reason,
    verdict: ruling.verdict,
    youDelta,
  };

  updateGame(id, current => {
    if (!current.duel) return current;
    const grid = placed ? setCell(current.grid, cell, String(claim.digit)) : current.grid;
    const next = {
      ...current.duel,
      ai: current.duel.ai + aiDelta,
      caught: current.duel.caught + (choice === 'challenge' && !holds ? 1 : 0),
      last: outcome,
      missed: current.duel.missed + (choice === 'pass' && !holds ? 1 : 0),
      owners: placed ? { ...current.duel.owners, [cell]: 'ai' as const } : current.duel.owners,
      pending: null,
      turn: 'you' as const,
      wrongCalls: current.duel.wrongCalls + (choice === 'challenge' && holds ? 1 : 0),
      you: current.duel.you + youDelta,
    };
    const notes = current.notes && placed ? { ...current.notes, [cell]: '' } : current.notes;
    const solved = grid === current.solution;
    const result: Partial<GameSummary> = solved
      ? { result: duelResult(next), status: 'finished', termination: 'duel' }
      : {};
    return { ...current, ...result, duel: next, grid, notes };
  });
  return outcome;
}
