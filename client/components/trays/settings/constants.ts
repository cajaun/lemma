import type { AgentName, Category, GameMode, HumanColor, ThemeMode } from './types';
import type { SymbolFallback, SymbolName } from '@/components/shared/sf-symbol';
import type { GameModeKind } from '@/types/games';
import type { Difficulty } from '@/utils/sudoku';

export const AGENT_LABELS: Record<AgentName, string> = {
  'material-mobility': 'Material + Mobility',
  'king-safety-position': 'King Safety + Position',
};

export const CATEGORY_TITLES: Record<Category, string> = {
  game: 'Game',
  gameplay: 'Gameplay',
  appearance: 'Appearance',
  haptics: 'Haptics',
};

// step positions inside the flat Settings tray
export const SETTINGS_STEP_INDEX = {
  settings: 0,
  game: 1,
  mode: 3,
  difficulty: 5,
  appearance: 7,
  haptics: 9,
} as const;

export const CATEGORY_STEP_INDEX: Record<Category, number> = {
  appearance: SETTINGS_STEP_INDEX.appearance,
  haptics: SETTINGS_STEP_INDEX.haptics,
  game: SETTINGS_STEP_INDEX.game,
  // the chess depth page is gone so this points back at Game
  gameplay: SETTINGS_STEP_INDEX.game,
};

export const CATEGORY_OPTIONS = [
  {
    fallback: 'game-controller-outline',
    icon: 'gamecontroller',
    key: 'game',
    title: 'Game',
  },
  {
    fallback: 'play-circle-outline',
    icon: 'play.circle',
    key: 'gameplay',
    title: 'Gameplay',
  },
  {
    fallback: 'color-palette-outline',
    icon: 'paintpalette',
    key: 'appearance',
    title: 'Appearance',
  },
  {
    fallback: 'pulse-outline',
    icon: 'iphone.radiowaves.left.and.right',
    key: 'haptics',
    title: 'Haptics',
  },
] as const satisfies readonly {
  fallback: SymbolFallback;
  icon: SymbolName;
  key: Category;
  title: string;
}[];

type ChoiceIcon = { fallback: SymbolFallback; icon: SymbolName };

export const GAME_MODE_OPTIONS = [
  { fallback: 'person-outline', icon: 'person', label: 'Human vs AI', value: 'human-vs-agent' },
  { fallback: 'hardware-chip-outline', icon: 'cpu', label: 'AI vs AI', value: 'agent-vs-agent' },
] as const satisfies readonly (ChoiceIcon & {
  label: string;
  value: GameMode;
})[];

export const HUMAN_COLOR_OPTIONS = [
  { fallback: 'ellipse-outline', icon: 'circle', label: 'White', value: 'white' },
  { fallback: 'ellipse', icon: 'circle.fill', label: 'Black', value: 'black' },
] as const satisfies readonly (ChoiceIcon & {
  label: string;
  value: HumanColor;
})[];

export const AGENT_OPTIONS = [
  {
    fallback: 'flash-outline',
    icon: 'bolt',
    label: AGENT_LABELS['material-mobility'],
    value: 'material-mobility',
  },
  {
    fallback: 'shield-outline',
    icon: 'shield.lefthalf.filled',
    label: AGENT_LABELS['king-safety-position'],
    value: 'king-safety-position',
  },
] as const satisfies readonly (ChoiceIcon & {
  label: string;
  value: AgentName;
})[];

export const THEME_OPTIONS = [
  {
    fallback: 'phone-portrait-outline',
    icon: 'iphone',
    label: 'System',
    value: 'system',
  },
  {
    fallback: 'sunny-outline',
    icon: 'sun.max',
    label: 'Light',
    value: 'light',
  },
  {
    fallback: 'moon-outline',
    icon: 'moon',
    label: 'Dark',
    value: 'dark',
  },
] as const satisfies readonly {
  fallback: SymbolFallback;
  icon: SymbolName;
  label: string;
  value: ThemeMode;
}[];

export const MODE_OPTIONS = [
  { fallback: 'grid-outline', icon: 'square.grid.3x3', label: 'Classic', value: 'classic' },
  { fallback: 'people-outline', icon: 'person.2', label: 'Duel', value: 'duel' },
] as const satisfies readonly (ChoiceIcon & { label: string; value: GameModeKind })[];

export const DIFFICULTY_OPTIONS = [
  { fallback: 'ellipse-outline', icon: 'circle', label: 'Easy', value: 'easy' },
  { fallback: 'contrast-outline', icon: 'circle.lefthalf.filled', label: 'Medium', value: 'medium' },
  { fallback: 'ellipse', icon: 'circle.fill', label: 'Hard', value: 'hard' },
] as const satisfies readonly (ChoiceIcon & { label: string; value: Difficulty })[];
