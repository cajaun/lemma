import type {
  AgentName,
  GameMode,
  HumanColor,
} from '@/components/trays/settings/types';
import type { Claim, Verdict } from '@/utils/referee';
import type { Difficulty } from '@/utils/sudoku';

export type GameModeKind = 'classic' | 'duel';

export type DuelOutcome = {
  id: string;
  claim: Claim;
  choice: 'pass' | 'challenge';
  verdict: Verdict;
  reason: string | null;
  detail: string | null;
  failedStep: number | null;
  placed: boolean;
  youDelta: number;
  aiDelta: number;
};

// whose turn it is, the points, which cells the AI filled and the claim waiting on the player
export type DuelState = {
  turn: 'you' | 'ai';
  you: number;
  ai: number;
  owners: Record<string, 'you' | 'ai'>;
  used: number[];
  pending: { id: string; claim: Claim; source: string; staged: string | null } | null;
  last: DuelOutcome | null;
  caught: number;
  missed: number;
  wrongCalls: number;
};

export type GameConfig = {
  gameMode: GameMode;
  humanColor: HumanColor;
  agent: AgentName;
  depths: Record<AgentName, number>;
  difficulty: Difficulty;
  mode?: GameModeKind;
};

export type GameStatus = 'active' | 'finished';

// each history entry reads cell:previous:next so undo can walk it back
export type GameSummary = {
  id: string;
  dayKey: string;
  createdAt: number;
  config: GameConfig;
  status: GameStatus;
  result: string | null;
  termination: string | null;
  puzzle: string;
  solution: string;
  grid: string;
  history: string[];
  moveCount: number;
  elapsedMs: number;
  mistakes: number;
  // pencil marks keyed by cell with the noted digits as a string
  notes?: Record<string, string>;
  duel?: DuelState;
  revision?: number;
  undoCount?: number;
  hintsUsed?: number;
};

export type GameMoves = {
  moves: string[];
};

export type GameLibrary = {
  version: 1;
  onboardingComplete: boolean;
  defaults: GameConfig;
  games: Record<string, GameSummary>;
};
