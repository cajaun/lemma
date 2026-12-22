import PUZZLES from '@/constants/puzzles.json';

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  hard: 'Hard',
  medium: 'Medium',
};

const BANK = PUZZLES as Record<Difficulty, [string, string][]>;

export const rowOf = (cell: number) => Math.floor(cell / 9);
export const colOf = (cell: number) => cell % 9;
export const boxOf = (cell: number) => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);

// rows then columns then boxes
export const UNITS: number[][] = [
  ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, b) =>
    Array.from({ length: 9 }, (_, i) => (Math.floor(b / 3) * 3 + Math.floor(i / 3)) * 9 + (b % 3) * 3 + (i % 3)),
  ),
];

export const PEERS: number[][] = Array.from({ length: 81 }, (_, cell) => {
  const peers = new Set<number>();
  for (const unit of UNITS) if (unit.includes(cell)) for (const other of unit) if (other !== cell) peers.add(other);
  return [...peers];
});

// the game id picks the puzzle so a game keeps the same board across launches
export function pickPuzzle(difficulty: Difficulty, seed: string) {
  const list = BANK[difficulty] ?? BANK.easy;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const [puzzle, solution] = list[hash % list.length];
  return { puzzle, solution };
}

export const setCell = (grid: string, cell: number, digit: string) =>
  grid.slice(0, cell) + digit + grid.slice(cell + 1);

export const emptyCount = (puzzle: string) => [...puzzle].filter(ch => ch === '0').length;

// the share of the open cells holding their right digit
export function solvedShare(puzzle: string, grid: string, solution: string) {
  let open = 0;
  let right = 0;
  for (let i = 0; i < 81; i += 1) {
    if (puzzle[i] !== '0') continue;
    open += 1;
    if (grid[i] === solution[i]) right += 1;
  }
  return open ? right / open : 1;
}

// a digit is done once all nine sit in their right cells
export function finishedDigits(grid: string, solution: string) {
  const counts = new Array(10).fill(0);
  for (let i = 0; i < 81; i += 1) if (grid[i] === solution[i]) counts[Number(grid[i])] += 1;
  return new Set(counts.flatMap((count, digit) => (digit > 0 && count === 9 ? [digit] : [])));
}

// a wrong digit gets fixed first and then the easiest single on the board
export function hintCell(grid: string, solution: string): number | null {
  for (let i = 0; i < 81; i += 1) if (grid[i] !== '0' && grid[i] !== solution[i]) return i;

  const candidates = (cell: number) => {
    const taken = new Set(PEERS[cell].map(peer => grid[peer]));
    return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(digit => !taken.has(String(digit)));
  };

  for (let i = 0; i < 81; i += 1) if (grid[i] === '0' && candidates(i).length === 1) return i;

  for (const unit of UNITS) {
    for (let digit = 1; digit <= 9; digit += 1) {
      if (unit.some(cell => grid[cell] === String(digit))) continue;
      const spots = unit.filter(cell => grid[cell] === '0' && candidates(cell).includes(digit));
      if (spots.length === 1) return spots[0];
    }
  }

  const open = [...grid].findIndex(ch => ch === '0');
  return open >= 0 ? open : null;
}

// the cells of every row column and box this cell finishes ordered out from the cell
export function completedCells(grid: string, solution: string, cell: number): number[] {
  const done = new Set<number>();
  for (const unit of UNITS) {
    if (!unit.includes(cell)) continue;
    if (unit.every(other => grid[other] === solution[other])) for (const other of unit) done.add(other);
  }
  return [...done];
}

export const cellDistance = (a: number, b: number) =>
  Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b));
