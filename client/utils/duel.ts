import DUEL_MOVES from '@/constants/duel-moves.json';
import type { DuelOutcome, DuelState, GameSummary } from '@/types/games';

import { cellName, parseCell, type Claim, type Step } from './referee';

type PoolMove = Claim & { source: string; staged: string | null };

const POOL = (DUEL_MOVES as { puzzles: Record<string, PoolMove[]> }).puzzles;

export const poolFor = (puzzle: string): PoolMove[] => POOL[puzzle] ?? [];

export const newDuel = (): DuelState => ({
  ai: 0,
  caught: 0,
  last: null,
  missed: 0,
  owners: {},
  pending: null,
  turn: 'you',
  used: [],
  wrongCalls: 0,
  you: 0,
});

// the board the referee sees leaves out the player's wrong digits
export function cleanGrid(game: GameSummary) {
  return [...game.grid].map((ch, i) => (ch === game.solution[i] ? ch : '0')).join('');
}

// a full grid ends a duel on points
export function duelResult(duel: DuelState) {
  if (duel.you > duel.ai) return 'duel-win';
  if (duel.you < duel.ai) return 'duel-loss';
  return 'duel-draw';
}

const cellLabel = (cell: string) => {
  try {
    const c = parseCell(cell);
    return `r${Math.floor(c / 9) + 1}c${(c % 9) + 1}`;
  } catch {
    return cell;
  }
};

const elimList = (step: Step) =>
  (step.eliminates ?? []).map(e => (typeof e === 'string' ? cellLabel(e) : cellLabel(e.cell))).join(', ');

// one plain sentence per step for the AI move tray
export function describeStep(step: Step): string {
  switch (step.technique) {
    case 'naked_single':
      return `${step.digit} is the only digit left for ${cellLabel(step.cell ?? '')}`;
    case 'hidden_single':
      return `In ${step.unit}, only ${cellLabel(step.cell ?? '')} can take a ${step.digit}`;
    case 'locked_candidates':
      return `In ${step.from}, ${step.digit} must sit where it meets ${step.to}, so ${elimList(step)} lose ${step.digit}`;
    case 'naked_pair':
      return `${(step.cells ?? []).map(cellLabel).join(' and ')} can only hold ${(step.digits ?? []).join(' and ')}, so ${elimList(step)} lose them`;
    default:
      return 'An unknown step';
  }
}

// one compact sentence for the whole claim, short enough for the bar under the board
export function summarizeClaim(claim: Claim): string {
  const part = (step: Step) => {
    switch (step.technique) {
      case 'naked_single':
        return `${step.digit} is the only digit left for ${cellLabel(step.cell ?? '')}`;
      case 'hidden_single':
        return `${cellLabel(step.cell ?? '')} is the only spot for ${step.digit} in ${step.unit}`;
      case 'locked_candidates':
        return `${step.from} locks ${step.digit} into ${step.to}`;
      case 'naked_pair':
        return `${(step.cells ?? []).map(cellLabel).join(' and ')} pair up on ${(step.digits ?? []).join(' and ')}`;
      default:
        return 'an unknown step';
    }
  };
  const parts = claim.steps.map(part);
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, so ${parts[parts.length - 1]}` : parts[0] ?? '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const TECHNIQUE_LABELS: Record<Step['technique'], string> = {
  hidden_single: 'Hidden single',
  locked_candidates: 'Locked candidates',
  naked_pair: 'Naked pair',
  naked_single: 'Naked single',
};

// the cells a claim points at so the board can light them while the tray is up
export function claimCells(claim: Claim): number[] {
  const cells = new Set<number>();
  for (const step of claim.steps) {
    for (const e of step.eliminates ?? []) {
      try {
        cells.add(parseCell(typeof e === 'string' ? e : e.cell));
      } catch {
        // a broken cell name has nothing to light
      }
    }
    for (const c of step.cells ?? []) {
      try {
        cells.add(parseCell(c));
      } catch {
        // as above
      }
    }
  }
  return [...cells];
}

export { cellName };

const an = (digit: number | string) => (String(digit) === '8' ? 'an' : 'a');

const orJoin = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}` : items[0] ?? '';

// the cells and digits the earlier steps take out, as the lead-in to the placing step
function clearedBy(steps: Step[]): string {
  const parts = steps.map(step => {
    const cells = (step.eliminates ?? []).map(e => cellLabel(typeof e === 'string' ? e : e.cell));
    const uniq = [...new Set(cells)];
    const what = step.technique === 'naked_pair' ? (step.digits ?? []).join(' and ') : String(step.digit ?? '');
    return uniq.length ? `${orJoin(uniq).replace(/ or /, ' and ')} ${uniq.length > 1 ? 'drop' : 'drops'} ${what}` : '';
  });
  return parts.filter(Boolean).join(' and ');
}

// why a sound claim holds, said in terms of the board
function proofOf(claim: Claim): string {
  const last = claim.steps[claim.steps.length - 1];
  const digit = last?.digit ?? claim.digit;
  const cell = cellLabel(last?.cell ?? claim.cell);
  const core =
    last?.technique === 'hidden_single'
      ? `no other cell in ${last.unit} can take ${an(digit)} ${digit}`
      : `nothing but ${digit} fits ${cell}`;
  const lead = clearedBy(claim.steps.slice(0, -1));
  const text = lead ? `Once ${lead}, ${core}` : core;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// why a broken claim fails, from the referee's finding at the failed step
function flawOf(outcome: DuelOutcome): string {
  const step = outcome.failedStep !== null ? outcome.claim.steps[outcome.failedStep] : undefined;
  const detail = (outcome.detail ?? '').replace(/\[([^\]]+)\]/, (_, list: string) => orJoin(list.split(', ')));
  const digit = step?.digit ?? outcome.claim.digit;
  const cell = cellLabel(step?.cell ?? outcome.claim.cell);
  switch (outcome.reason) {
    case 'not_a_single':
      if (step?.technique === 'hidden_single') {
        const rivals = detail.replace(/^.* could also go in /, '').split(', ');
        return `${an(digit) === 'an' ? 'An' : 'A'} ${digit} could also go in ${orJoin(rivals)}, so ${cell} is not the only spot`;
      }
      return `The ${digit} is not forced: ${detail}`;
    case 'digit_ruled_out':
      return `There is already ${an(digit)} ${digit} in the row, column or box of ${cell}`;
    case 'pair_has_other_candidates':
      return `Not a pair: ${detail}`;
    case 'candidate_outside_intersection':
      return `Not locked: ${detail}`;
    default:
      return detail ? detail.charAt(0).toUpperCase() + detail.slice(1) : 'The reasoning could not be followed';
  }
}

export type RulingCopy = { delta: string; good: boolean; title: string; verdict: string; why: string };

// the ruling page: how the call went, whether the reasoning held, and the reason in board terms
export function explainRuling(outcome: DuelOutcome): RulingCopy {
  const holds = outcome.verdict === 'valid';
  const steps = outcome.claim.steps.length;
  const challenged = outcome.choice === 'challenge';
  const where =
    outcome.failedStep !== null && steps > 1 ? `Breaks at step ${outcome.failedStep + 1} of ${steps}` : 'The reasoning breaks';
  const digitNote = outcome.placed ? `the ${outcome.claim.digit} still stands` : `the ${outcome.claim.digit} comes off`;
  return {
    delta: challenged ? (holds ? 'AI +1 · You −1' : 'You +2') : 'AI +1',
    good: challenged ? !holds : holds,
    title: challenged ? (holds ? 'Bad challenge' : 'You caught it') : holds ? 'Fair move' : 'It fooled you',
    verdict: holds ? `Every step checks out` : `${where} · ${digitNote}`,
    why: holds ? proofOf(outcome.claim) : flawOf(outcome),
  };
}
