import { readFileSync } from 'node:fs';
import { honestClaim, judge, parseCell } from '../../client/utils/referee.ts';

const moves = JSON.parse(readFileSync('../client/constants/duel-moves.json', 'utf8')).puzzles;
const bank = JSON.parse(readFileSync('../client/constants/puzzles.json', 'utf8'));
let mismatch = 0;
let games = 0;
let stuck = 0;
let aiPasses = 0;
let turns = 0;
const verdicts: Record<string, number> = {};
let seed = 1;
const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

for (const pairs of Object.values(bank) as [string, string][][]) {
  for (const [puzzle, solution] of pairs) {
    const pool = moves[puzzle] ?? [];
    for (const m of pool) if (judge(puzzle, m, solution).verdict !== m.start_verdict) mismatch += 1;
    // a full duel where the player always places a right digit and passes or challenges at random
    let grid = puzzle;
    const used = new Set<number>();
    let turn: 'you' | 'ai' = 'you';
    let guard = 0;
    while (grid !== solution && guard < 400) {
      guard += 1;
      turns += 1;
      if (turn === 'you') {
        const open = [...grid].flatMap((ch, i) => (ch === '0' ? [i] : []));
        const c = open[Math.floor(rand() * open.length)];
        grid = grid.slice(0, c) + solution[c] + grid.slice(c + 1);
        turn = 'ai';
        continue;
      }
      const i = pool.findIndex((m: any, k: number) => !used.has(k) && grid[parseCell(m.cell)] === '0');
      const claim = i >= 0 ? pool[i] : honestClaim(grid);
      if (i >= 0) used.add(i);
      turn = 'you';
      if (!claim) { aiPasses += 1; continue; }
      const r = judge(grid, claim, solution);
      verdicts[r.verdict] = (verdicts[r.verdict] ?? 0) + 1;
      const c = parseCell(claim.cell);
      if (String(claim.digit) === solution[c] && grid[c] === '0') grid = grid.slice(0, c) + solution[c] + grid.slice(c + 1);
    }
    games += 1;
    if (grid !== solution) stuck += 1;
  }
}
console.log({ aiPasses, games, mismatch, stuck, turns, verdicts });
process.exit(mismatch || stuck ? 1 : 0);
