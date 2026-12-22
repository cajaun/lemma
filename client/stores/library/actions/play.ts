import { GAME_TIME_LIMIT_MS } from '@/constants/game-rules';
import type { GameSummary } from '@/types/games';
import { duelResult } from '@/utils/duel';
import { PEERS, hintCell, setCell } from '@/utils/sudoku';

import { libraryAtom, newGameSummary, selectedGameIdAtom, store, updateGame } from '../state';

export type EntryResult = 'correct' | 'wrong' | 'erased' | 'ignored';

const gameOf = (id: string) => store.get(libraryAtom)?.games[id] ?? null;

// a cell takes a digit when it is open and does not already hold its right digit
export function isEditable(game: GameSummary, cell: number) {
  return game.puzzle[cell] === '0' && game.grid[cell] !== game.solution[cell];
}

// a placed digit clears the cell's notes and a right digit clears itself from its peers' notes
function clearNotes(game: GameSummary, cell: number, digit: string) {
  if (!game.notes) return game.notes;
  const notes = { ...game.notes };
  delete notes[cell];
  if (digit !== '0' && digit === game.solution[cell]) {
    for (const peer of PEERS[cell]) {
      const marks = notes[peer];
      if (marks?.includes(digit)) notes[peer] = marks.replace(digit, '');
    }
  }
  return notes;
}

// writes one cell and finishes the game once the grid matches the solution
function writeCell(game: GameSummary, cell: number, digit: string, extra: Partial<GameSummary> = {}): GameSummary {
  const grid = setCell(game.grid, cell, digit);
  const history = [...game.history, `${cell}:${game.grid[cell]}:${digit}`];
  const solved = grid === game.solution;
  const next = { ...game, ...extra, grid, history, moveCount: history.length, notes: clearNotes(game, cell, digit) };
  if (!solved) return next;
  // a duel ends on points and a classic game on the solve
  if (next.duel) return { ...next, result: duelResult(next.duel), status: 'finished' as const, termination: 'duel' };
  return { ...next, result: 'solved', status: 'finished' as const, termination: 'solved' };
}

// the same digit again clears a wrong cell and a new digit replaces it
export function enterDigit(id: string, cell: number, digit: number): EntryResult {
  const game = gameOf(id);
  if (!game || game.status !== 'active' || !isEditable(game, cell)) return 'ignored';
  // in a duel the player only enters on their own turn
  if (game.duel && (game.duel.turn !== 'you' || game.duel.pending)) return 'ignored';
  const next = String(digit);
  if (digit === 0 || game.grid[cell] === next) {
    if (game.grid[cell] === '0') return 'ignored';
    updateGame(id, live => writeCell(live, cell, '0'));
    return 'erased';
  }
  if (next === game.solution[cell]) {
    updateGame(id, live =>
      writeCell(live, cell, next, live.duel ? { duel: { ...live.duel, owners: { ...live.duel.owners, [cell]: 'you' }, turn: 'ai', you: live.duel.you + 1 } } : {}),
    );
    return 'correct';
  }
  // a wrong digit in a duel still hands the turn to the AI
  updateGame(id, live =>
    writeCell(live, cell, next, { mistakes: live.mistakes + 1, ...(live.duel ? { duel: { ...live.duel, turn: 'ai' as const } } : null) }),
  );
  return 'wrong';
}

// a note on an empty cell turns on or off
export function toggleNote(id: string, cell: number, digit: number) {
  const game = gameOf(id);
  if (!game || game.status !== 'active' || game.grid[cell] !== '0' || game.puzzle[cell] !== '0') return false;
  const mark = String(digit);
  updateGame(id, live => {
    const current = live.notes?.[cell] ?? '';
    const marks = current.includes(mark)
      ? current.replace(mark, '')
      : [...current + mark].sort().join('');
    return { ...live, notes: { ...live.notes, [cell]: marks } };
  });
  return true;
}

// a hint fills one cell with its right digit and returns that cell
export function revealHint(id: string): number | null {
  const game = gameOf(id);
  if (!game || game.status !== 'active' || game.duel) return null;
  const cell = hintCell(game.grid, game.solution);
  if (cell === null) return null;
  updateGame(id, live =>
    writeCell(live, cell, live.solution[cell], { hintsUsed: (live.hintsUsed ?? 0) + 1 }),
  );
  return cell;
}

// Start over keeps the puzzle and settings and bumps the revision
export function restartGame(id: string) {
  updateGame(id, game => ({
    ...newGameSummary(game.id, game.config, game.dayKey, game.createdAt),
    grid: game.puzzle,
    puzzle: game.puzzle,
    revision: (game.revision ?? 0) + 1,
    solution: game.solution,
  }));
}

export function restartSelectedGame() {
  const id = store.get(selectedGameIdAtom);
  if (id) restartGame(id);
}

function endEarly(id: string, termination: string, extra: Partial<GameSummary> = {}) {
  updateGame(id, game =>
    game.status === 'active' ? { ...game, ...extra, result: termination, status: 'finished', termination } : game,
  );
}

// a delay lets a closing tray finish before the whole sheet re-renders for the ended game
export function resignSelectedGame(delayMs = 0) {
  const id = store.get(selectedGameIdAtom);
  if (!id) return;
  if (delayMs > 0) setTimeout(() => endEarly(id, 'resignation'), delayMs);
  else endEarly(id, 'resignation');
}

export function timeOutGame(id: string) {
  endEarly(id, 'timeout', { elapsedMs: GAME_TIME_LIMIT_MS });
}

// takes back the last entry and keeps the mistake count
export function undoSelectedTurn() {
  const id = store.get(selectedGameIdAtom);
  const game = id ? gameOf(id) : null;
  // a duel has no take backs since the AI already answered the move
  if (!id || !game || game.status !== 'active' || game.history.length === 0 || game.duel) return false;
  const last = game.history[game.history.length - 1];
  const [cell, previous] = last.split(':');
  const history = game.history.slice(0, -1);
  updateGame(id, current => ({
    ...current,
    grid: setCell(current.grid, Number(cell), previous),
    history,
    moveCount: history.length,
    undoCount: (current.undoCount ?? 0) + 1,
  }));
  return true;
}

export function spendHint(id: string) {
  updateGame(id, game => ({ ...game, hintsUsed: (game.hintsUsed ?? 0) + 1 }));
}

// the clock counts for games in play with no limit
export function addElapsed(id: string, ms: number) {
  if (ms <= 0) return;
  updateGame(id, game => (game.status === 'active' ? { ...game, elapsedMs: game.elapsedMs + ms } : game));
}
