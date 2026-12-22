import type { SettingsInfo } from '@/components/trays/settings/info-content';

import type { PLAYER_CARDS } from './player-stat-pages';

type CardKey = (typeof PLAYER_CARDS)[number]['key'];

// one explainer per card and only games with at least one entry count
export const PLAYER_CARD_INFO: Record<CardKey, Pick<SettingsInfo, 'items'>> = {
  advanced: {
    items: [
      { body: 'How many times you started a puzzle over', title: 'Restarts' },
      { body: 'The most entries in one game', title: 'Longest' },
      { body: 'Entries you took back and games that ended before the grid was full', title: 'Undos and unsolved' },
    ],
  },
  board: {
    items: [
      { body: 'Every digit you placed or erased', title: 'Moves' },
      { body: 'The share of your finished games that you solved', title: 'Solve rate' },
      { body: 'Wrong digits you placed and cells a hint filled for you', title: 'Mistakes and hints' },
    ],
  },
  games: {
    items: [
      { body: 'Your games with at least one entry', title: 'Started' },
      { body: 'The puzzles you solved and how many had no mistakes', title: 'Solved and clean solves' },
      { body: 'The share of your started games that reached an end', title: 'Completed' },
    ],
  },
  speed: {
    items: [
      { body: 'The least time a solved puzzle took on its clock', title: 'Fastest solve' },
      { body: 'The time a solved puzzle took on average', title: 'Average' },
      { body: 'The time across all your games', title: 'Total' },
      { body: 'Your total time spread over the moves you made', title: 'Per move' },
    ],
  },
};
