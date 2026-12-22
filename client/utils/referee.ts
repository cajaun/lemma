// the on-device referee and solver, a line for line port of research/lemma_core so both rule the same way

export type Elimination = { cell: string; digit: number };

export type Step = {
  technique: 'naked_single' | 'hidden_single' | 'locked_candidates' | 'naked_pair';
  cell?: string;
  digit?: number;
  unit?: string;
  from?: string;
  to?: string;
  cells?: string[];
  digits?: number[];
  eliminates?: (Elimination | string)[];
};

export type Claim = { cell: string; digit: number; steps: Step[] };

export type Verdict = 'valid' | 'invalid' | 'wrong_digit' | 'malformed';

export type Ruling = {
  verdict: Verdict;
  failedStep: number | null;
  reason: string | null;
  detail: string | null;
};

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const UNITS: Record<string, number[]> = {};
for (let i = 0; i < 9; i += 1) {
  UNITS[`row ${i + 1}`] = Array.from({ length: 9 }, (_, c) => i * 9 + c);
  UNITS[`col ${i + 1}`] = Array.from({ length: 9 }, (_, r) => r * 9 + i);
  UNITS[`box ${i + 1}`] = Array.from(
    { length: 9 },
    (_, k) => (Math.floor(i / 3) * 3 + Math.floor(k / 3)) * 9 + (i % 3) * 3 + (k % 3),
  );
}
const UNIT_NAMES = Object.keys(UNITS);
const PEERS: number[][] = Array.from({ length: 81 }, (_, cell) => {
  const peers = new Set<number>();
  for (const name of UNIT_NAMES) if (UNITS[name].includes(cell)) for (const c of UNITS[name]) if (c !== cell) peers.add(c);
  return [...peers].sort((a, b) => a - b);
});

export const cellName = (cell: number) => `r${Math.floor(cell / 9) + 1}c${(cell % 9) + 1}`;

class Malformed extends Error {}
class Fail extends Error {
  reason: string;
  detail: string;
  constructor(reason: string, detail = '') {
    super(reason);
    this.reason = reason;
    this.detail = detail;
  }
}

export function parseCell(text: unknown): number {
  if (typeof text !== 'string') throw new Malformed(`cell must be a string like r3c5, got ${JSON.stringify(text)}`);
  const m = /^\s*r\s*([1-9])\s*c\s*([1-9])\s*$/i.exec(text);
  if (!m) throw new Malformed(`bad cell ${JSON.stringify(text)}`);
  return (Number(m[1]) - 1) * 9 + Number(m[2]) - 1;
}

const KIND: Record<string, string> = { b: 'box', block: 'box', box: 'box', c: 'col', col: 'col', column: 'col', r: 'row', row: 'row' };

export function parseUnit(text: unknown): string {
  if (typeof text !== 'string') throw new Malformed(`unit must be a string like 'row 3', got ${JSON.stringify(text)}`);
  const m = /^\s*(row|r|column|col|c|box|block|b)\s*([1-9])\s*$/i.exec(text);
  if (!m) throw new Malformed(`bad unit ${JSON.stringify(text)}`);
  return `${KIND[m[1].toLowerCase()]} ${m[2]}`;
}

function parseDigit(value: unknown): number {
  if (typeof value === 'boolean' || (typeof value !== 'number' && typeof value !== 'string'))
    throw new Malformed(`digit must be 1-9, got ${JSON.stringify(value)}`);
  const d = typeof value === 'number' ? value : /^\s*[+-]?\d+\s*$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(d) || d < 1 || d > 9) throw new Malformed(`digit must be 1-9, got ${JSON.stringify(value)}`);
  return d;
}

function field(step: Record<string, unknown>, key: string): unknown {
  if (!(key in step)) throw new Malformed(`step is missing '${key}'`);
  return step[key];
}

// a grid plus candidate eliminations made so far
class State {
  grid: number[];
  eliminated: Set<string>;
  constructor(grid: number[], eliminated?: Set<string>) {
    this.grid = [...grid];
    this.eliminated = new Set(eliminated);
  }
  copy() {
    return new State(this.grid, this.eliminated);
  }
  candidates(cell: number): Set<number> {
    if (this.grid[cell]) return new Set();
    const taken = new Set(PEERS[cell].map(p => this.grid[p]));
    return new Set(DIGITS.filter(d => !taken.has(d) && !this.eliminated.has(`${cell}:${d}`)));
  }
  placedIn(unit: string, digit: number) {
    return UNITS[unit].some(c => this.grid[c] === digit);
  }
}

const names = (cells: number[]) => cells.map(cellName).join(', ');
const sorted = (set: Set<number>) => [...set].sort((a, b) => a - b);

function nakedSingle(state: State, step: Record<string, unknown>) {
  const cell = parseCell(field(step, 'cell'));
  const digit = parseDigit(field(step, 'digit'));
  if (state.grid[cell]) throw new Fail('cell_filled', `${cellName(cell)} already holds ${state.grid[cell]}`);
  const cands = state.candidates(cell);
  if (!cands.has(digit)) throw new Fail('digit_ruled_out', `${digit} cannot go in ${cellName(cell)}`);
  if (cands.size !== 1) {
    const others = sorted(cands).filter(d => d !== digit);
    throw new Fail('not_a_single', `${cellName(cell)} can still take [${others.join(', ')}]`);
  }
  state.grid[cell] = digit;
}

function hiddenSingle(state: State, step: Record<string, unknown>) {
  const unit = parseUnit(field(step, 'unit'));
  const cell = parseCell(field(step, 'cell'));
  const digit = parseDigit(field(step, 'digit'));
  if (!UNITS[unit].includes(cell)) throw new Fail('cell_not_in_unit', `${cellName(cell)} is not in ${unit}`);
  if (state.grid[cell]) throw new Fail('cell_filled', `${cellName(cell)} already holds ${state.grid[cell]}`);
  if (state.placedIn(unit, digit)) throw new Fail('digit_present_in_unit', `${unit} already has a ${digit}`);
  if (!state.candidates(cell).has(digit)) throw new Fail('digit_ruled_out', `${digit} cannot go in ${cellName(cell)}`);
  const rivals = UNITS[unit].filter(c => c !== cell && state.candidates(c).has(digit));
  if (rivals.length) throw new Fail('not_a_single', `${digit} could also go in ${names(rivals)}`);
  state.grid[cell] = digit;
}

function lockedCandidates(state: State, step: Record<string, unknown>) {
  const digit = parseDigit(field(step, 'digit'));
  const src = parseUnit(field(step, 'from'));
  const dst = parseUnit(field(step, 'to'));
  const targets = field(step, 'eliminates');
  if (!Array.isArray(targets) || targets.length === 0) throw new Malformed('eliminates must be a non-empty list of cells');
  // each entry is a cell name or a {cell, digit} pair whose digit matches the step
  const cells: number[] = [];
  for (const t of targets) {
    if (t !== null && typeof t === 'object' && !Array.isArray(t)) {
      const pair = t as Record<string, unknown>;
      if (parseDigit(field(pair, 'digit')) !== digit)
        throw new Fail('elimination_outside_pattern', `locked candidates on ${digit} cannot remove ${String(pair.digit)}`);
      cells.push(parseCell(field(pair, 'cell')));
    } else cells.push(parseCell(t));
  }
  if (src.startsWith('box') === dst.startsWith('box'))
    throw new Fail('units_do_not_intersect', `${src} and ${dst} must be one box and one row or column`);
  const inter = new Set(UNITS[src].filter(c => UNITS[dst].includes(c)));
  if (inter.size !== 3) throw new Fail('units_do_not_intersect', `${src} and ${dst} do not share three cells`);
  if (state.placedIn(src, digit)) throw new Fail('digit_present_in_unit', `${src} already has a ${digit}`);
  const spots = UNITS[src].filter(c => state.candidates(c).has(digit));
  if (!spots.length) throw new Fail('no_candidates', `${digit} has no place left in ${src}`);
  const outside = spots.filter(c => !inter.has(c));
  if (outside.length)
    throw new Fail('candidate_outside_intersection', `${digit} can still go in ${names(outside)} inside ${src}`);
  for (const c of cells) {
    if (!UNITS[dst].includes(c) || inter.has(c))
      throw new Fail('elimination_outside_pattern', `${cellName(c)} is not in ${dst} outside ${src}`);
    if (state.grid[c]) throw new Fail('cell_filled', `${cellName(c)} already holds ${state.grid[c]}`);
  }
  for (const c of cells) state.eliminated.add(`${c}:${digit}`);
}

function nakedPair(state: State, step: Record<string, unknown>) {
  const unit = parseUnit(field(step, 'unit'));
  const pair = field(step, 'cells');
  const digits = field(step, 'digits');
  const targets = field(step, 'eliminates');
  if (!Array.isArray(pair) || pair.length !== 2) throw new Malformed('cells must list two cells');
  if (!Array.isArray(digits) || digits.length !== 2) throw new Malformed('digits must list two digits');
  if (!Array.isArray(targets) || targets.length === 0) throw new Malformed('eliminates must be a non-empty list');
  const [a, b] = pair.map(parseCell);
  const [x, y] = digits.map(parseDigit);
  if (a === b || x === y) throw new Malformed('a pair needs two different cells and two different digits');
  const elims: [number, number][] = targets.map(t => {
    if (t === null || typeof t !== 'object' || Array.isArray(t)) throw new Malformed('each elimination must be {cell, digit}');
    const e = t as Record<string, unknown>;
    return [parseCell(field(e, 'cell')), parseDigit(field(e, 'digit'))];
  });
  for (const c of [a, b]) {
    if (!UNITS[unit].includes(c)) throw new Fail('cell_not_in_unit', `${cellName(c)} is not in ${unit}`);
    if (state.grid[c]) throw new Fail('cell_filled', `${cellName(c)} already holds ${state.grid[c]}`);
    const extra = sorted(state.candidates(c)).filter(d => d !== x && d !== y);
    if (extra.length) throw new Fail('pair_has_other_candidates', `${cellName(c)} can also take [${extra.join(', ')}]`);
    if (!state.candidates(c).size) throw new Fail('no_candidates', `${cellName(c)} has no candidates`);
  }
  for (const [c, d] of elims) {
    if (!UNITS[unit].includes(c) || c === a || c === b || (d !== x && d !== y))
      throw new Fail('elimination_outside_pattern', `${d} in ${cellName(c)} does not follow from the pair`);
    if (state.grid[c]) throw new Fail('cell_filled', `${cellName(c)} already holds ${state.grid[c]}`);
  }
  for (const [c, d] of elims) state.eliminated.add(`${c}:${d}`);
}

const STEPS: Record<string, (state: State, step: Record<string, unknown>) => void> = {
  hidden_single: hiddenSingle,
  locked_candidates: lockedCandidates,
  naked_pair: nakedPair,
  naked_single: nakedSingle,
};

const toGrid = (grid: string | number[]) => (typeof grid === 'string' ? [...grid].map(Number) : grid);
const ruling = (verdict: Verdict, failedStep: number | null = null, reason: string | null = null, detail: string | null = null): Ruling => ({
  detail,
  failedStep,
  reason,
  verdict,
});

// rules on a claim against the board as it stands
export function judge(gridInput: string | number[], claim: unknown, solutionInput?: string | number[]): Ruling {
  const grid = toGrid(gridInput);
  const solution = solutionInput === undefined ? undefined : toGrid(solutionInput);
  let target: number;
  let digit: number;
  let steps: Record<string, unknown>[];
  try {
    if (claim === null || typeof claim !== 'object' || Array.isArray(claim)) throw new Malformed('claim must be an object');
    const c = claim as Record<string, unknown>;
    target = parseCell(field(c, 'cell'));
    digit = parseDigit(field(c, 'digit'));
    const raw = field(c, 'steps');
    if (!Array.isArray(raw) || raw.length === 0) throw new Malformed('steps must be a non-empty list');
    for (const step of raw) {
      if (step === null || typeof step !== 'object' || Array.isArray(step)) throw new Malformed('each step must be an object');
      const technique = (step as Record<string, unknown>).technique;
      if (typeof technique !== 'string' || !Object.hasOwn(STEPS, technique))
        throw new Malformed(`unknown technique ${JSON.stringify(technique)}`);
    }
    steps = raw as Record<string, unknown>[];
    const last = steps[steps.length - 1];
    if (last.technique !== 'naked_single' && last.technique !== 'hidden_single')
      throw new Malformed('the last step must be a single that places the claimed digit');
    if (parseCell(field(last, 'cell')) !== target || parseDigit(field(last, 'digit')) !== digit)
      throw new Malformed('the last step must place the claimed digit in the claimed cell');
    if (grid[target]) throw new Malformed(`${cellName(target)} is not empty`);
  } catch (e) {
    if (e instanceof Malformed) return ruling('malformed', null, 'malformed', e.message);
    throw e;
  }

  const wrong = solution !== undefined && solution[target] !== digit;
  const state = new State(grid);
  for (let i = 0; i < steps.length; i += 1) {
    try {
      STEPS[String(steps[i].technique)](state, steps[i]);
    } catch (e) {
      if (e instanceof Malformed) return ruling('malformed', i, 'malformed', e.message);
      if (e instanceof Fail) return ruling(wrong ? 'wrong_digit' : 'invalid', i, e.reason, e.detail);
      throw e;
    }
  }
  if (wrong) return ruling('wrong_digit', null, 'unsound', 'the steps hold but the digit disagrees with the solution');
  return ruling('valid');
}

// the solver half, used for the AI's fallback moves once its pool runs dry

const BOXES = UNIT_NAMES.filter(n => n.startsWith('box'));
const LINES = UNIT_NAMES.filter(n => !n.startsWith('box'));
const UNIT_PREFERENCE = [...BOXES, ...UNIT_NAMES.filter(n => n.startsWith('row')), ...UNIT_NAMES.filter(n => n.startsWith('col'))];

function singleStep(state: State, cell: number): Step | null {
  if (state.grid[cell]) return null;
  const cands = state.candidates(cell);
  if (cands.size === 1) return { cell: cellName(cell), digit: [...cands][0], technique: 'naked_single' };
  for (const d of sorted(cands)) {
    for (const unit of UNIT_PREFERENCE) {
      const cells = UNITS[unit];
      if (!cells.includes(cell) || state.placedIn(unit, d)) continue;
      if (cells.every(c => c === cell || !state.candidates(c).has(d)))
        return { cell: cellName(cell), digit: d, technique: 'hidden_single', unit };
    }
  }
  return null;
}

function eliminationSteps(state: State): Step[] {
  const steps: Step[] = [];
  for (const box of BOXES) {
    for (const line of LINES) {
      const inter = new Set(UNITS[box].filter(c => UNITS[line].includes(c)));
      if (inter.size !== 3) continue;
      for (const d of DIGITS) {
        for (const [src, dst] of [
          [box, line],
          [line, box],
        ]) {
          if (state.placedIn(src, d)) continue;
          const spots = UNITS[src].filter(c => state.candidates(c).has(d));
          if (!spots.length || spots.some(c => !inter.has(c))) continue;
          const hits = UNITS[dst].filter(c => !inter.has(c) && state.candidates(c).has(d));
          if (hits.length)
            steps.push({ digit: d, eliminates: hits.map(c => ({ cell: cellName(c), digit: d })), from: src, technique: 'locked_candidates', to: dst });
        }
      }
    }
  }
  for (const unit of UNIT_NAMES) {
    const open = UNITS[unit].filter(c => !state.grid[c]);
    for (let i = 0; i < open.length; i += 1) {
      const ca = state.candidates(open[i]);
      if (ca.size !== 2) continue;
      for (const b of open.slice(i + 1)) {
        const cb = state.candidates(b);
        if (cb.size !== 2 || ![...ca].every(d => cb.has(d))) continue;
        const [x, y] = sorted(ca);
        const hits = open.flatMap(c => (c === open[i] || c === b ? [] : [x, y].filter(d => state.candidates(c).has(d)).map(d => ({ cell: cellName(c), digit: d }))));
        if (hits.length) steps.push({ cells: [cellName(open[i]), cellName(b)], digits: [x, y], eliminates: hits, technique: 'naked_pair', unit });
      }
    }
  }
  return steps;
}

function applyElimination(state: State, step: Step) {
  const next = state.copy();
  for (const e of step.eliminates ?? []) {
    if (typeof e === 'string') next.eliminated.add(`${parseCell(e)}:${step.digit}`);
    else next.eliminated.add(`${parseCell(e.cell)}:${e.digit}`);
  }
  return next;
}

// 'one' when the cell is a single now and 'two' when one elimination makes it a single
export function classify(gridInput: string | number[], cell: number): { group: 'one' | 'two'; steps: Step[] } | null {
  const state = new State(toGrid(gridInput));
  const first = singleStep(state, cell);
  if (first) return { group: 'one', steps: [first] };
  for (const elim of eliminationSteps(state)) {
    const last = singleStep(applyElimination(state, elim), cell);
    if (last) return { group: 'two', steps: [elim, last] };
  }
  return null;
}

// an honest claim for the easiest open cell, used when the AI has nothing prepared
export function honestClaim(gridInput: string | number[]): Claim | null {
  const grid = toGrid(gridInput);
  let fallback: Claim | null = null;
  for (let cell = 0; cell < 81; cell += 1) {
    if (grid[cell]) continue;
    const found = classify(grid, cell);
    if (!found) continue;
    const claim = { cell: cellName(cell), digit: found.steps[found.steps.length - 1].digit!, steps: found.steps };
    if (found.group === 'one') return claim;
    fallback ??= claim;
  }
  return fallback;
}
