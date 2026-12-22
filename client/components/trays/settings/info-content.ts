import type { SymbolFallback, SymbolName } from '@/components/shared/sf-symbol';

export type SettingsInfoKey =
  'appearance' | 'difficulty' | 'game' | 'game-mode' | 'haptics' | 'play-as' | 'strategy';

export type SettingsInfo = {
  fallback: SymbolFallback;
  icon: SymbolName;
  items: { body: string; title: string }[];
  title: string;
};

export const SETTINGS_INFO: Record<SettingsInfoKey, SettingsInfo> = {
  appearance: {
    fallback: 'color-palette-outline',
    icon: 'paintpalette.fill',
    items: [
      { body: 'Lemma follows your device and switches between light and dark with it', title: 'System' },
      { body: 'You keep one theme whatever your device uses', title: 'Light and Dark' },
    ],
    title: 'Appearance',
  },
  difficulty: {
    fallback: 'speedometer-outline',
    icon: 'gauge.with.dots.needle.67percent',
    items: [
      { body: 'Basic moves solve the whole grid and more digits start on the board', title: 'Easy' },
      { body: 'Basic moves still solve it but fewer digits start on the board', title: 'Medium' },
      {
        body: 'Some cells need a digit ruled out of a row, column or box before they open up',
        title: 'Hard',
      },
      {
        body: 'Changing it mid-game starts a new puzzle and keeps the old one in your history',
        title: 'During a game',
      },
    ],
    title: 'Difficulty',
  },
  game: {
    fallback: 'game-controller-outline',
    icon: 'gamecontroller.fill',
    items: [
      { body: 'You solve alone or take turns with an AI that explains its moves', title: 'Mode' },
      { body: 'You pick how hard new puzzles start', title: 'Difficulty' },
    ],
    title: 'Game',
  },
  'game-mode': {
    fallback: 'people-outline',
    icon: 'person.2.fill',
    items: [
      { body: 'You fill the grid on your own against the clock', title: 'Classic' },
      {
        body: 'You and the AI take turns. Each AI move names its technique, and you pass or challenge it',
        title: 'Duel',
      },
      {
        body: 'Catching a broken explanation earns 2 points, while a wrong challenge costs you 1',
        title: 'Scoring',
      },
      {
        body: 'Changing the mode mid-game starts a new game and keeps the old one in your history',
        title: 'During a game',
      },
    ],
    title: 'Mode',
  },
  haptics: {
    fallback: 'pulse-outline',
    icon: 'iphone.radiowaves.left.and.right',
    items: [
      { body: 'Your phone taps back when you move a piece or pick a game or open a tray', title: 'Taps' },
      { body: 'Turn them off and Lemma stays still while everything else works the same', title: 'Off' },
    ],
    title: 'Haptics',
  },
  'play-as': {
    fallback: 'ellipse-outline',
    icon: 'circle.lefthalf.filled',
    items: [
      { body: 'You move first and the AI answers', title: 'White' },
      { body: 'The AI opens and you reply', title: 'Black' },
      {
        body: 'Switching colour mid-game starts a new game and keeps the old one in your history',
        title: 'During a game',
      },
    ],
    title: 'Play as',
  },
  strategy: {
    fallback: 'hardware-chip-outline',
    icon: 'cpu.fill',
    items: [
      {
        body: 'It counts material and adds points for each extra legal move it has over you and for pieces on the four centre squares, so it plays active chess and hunts loose pieces',
        title: 'Material + Mobility',
      },
      {
        body: 'It counts the same material, then rewards a pawn shield in front of its king, healthy pawns and developed knights and bishops, so it plays solid positional chess',
        title: 'King Safety + Position',
      },
    ],
    title: 'AI strategy',
  },
};
