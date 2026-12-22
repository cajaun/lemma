import { readFileSync } from 'node:fs';
import { classify, judge } from '../../client/utils/referee.ts';

const cases = JSON.parse(readFileSync(process.argv[2], 'utf8'));
// compares with keys sorted so only content counts
const canon = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
let bad = 0;
let classifyBad = 0;
for (const c of cases) {
  const r = judge(c.grid, c.claim, c.solution);
  const got = { verdict: r.verdict, failedStep: r.failedStep, reason: r.reason };
  if (JSON.stringify(got) !== JSON.stringify(c.expected)) {
    if (bad < 5) console.log('MISMATCH', JSON.stringify(c.claim), 'py', c.expected, 'ts', got);
    bad += 1;
  }
  const first = [...c.grid].findIndex((ch: string) => ch === '0');
  const k = classify(c.grid, first);
  if (canon(k) !== canon(c.classify_first_empty)) {
    if (classifyBad < 3) console.log('CLASSIFY MISMATCH', JSON.stringify(k), JSON.stringify(c.classify_first_empty));
    classifyBad += 1;
  }
}
console.log(`${cases.length} cases, ${bad} ruling mismatches, ${classifyBad} solver mismatches`);
process.exit(bad || classifyBad ? 1 : 0);
