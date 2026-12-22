import type { StatPage } from '@/components/trays/shared/stats/stat-card';
import type { PlayerStats } from '@/stores/library/stats';

import { clock, duration, perMove, percent } from './stats-format';

export const PLAYER_CARDS = [
  { fallback: 'trophy-outline', icon: 'trophy', key: 'games', title: 'Games' },
  { fallback: 'stopwatch-outline', icon: 'stopwatch', key: 'speed', title: 'Speed' },
  { fallback: 'grid-outline', icon: 'square.grid.3x3', key: 'board', title: 'Board' },
  { fallback: 'options-outline', icon: 'slider.horizontal.3', key: 'advanced', title: 'Advanced' },
] as const satisfies readonly Omit<StatPage, 'cells'>[];

export function playerStatPages(stats: PlayerStats): StatPage[] {
  return [
    {
      cells: [
        { fallback: 'play', icon: 'play.fill', label: 'Started', value: String(stats.started) },
        { fallback: 'trophy', icon: 'trophy.fill', label: 'Solved', value: String(stats.solved) },
        { fallback: 'sparkles', icon: 'sparkles', label: 'Clean solves', value: String(stats.cleanSolves) },
        {
          fallback: 'checkmark-circle',
          icon: 'checkmark.circle.fill',
          label: 'Completed',
          value: percent(stats.completedShare),
        },
      ],
      ...PLAYER_CARDS[0],
    },
    {
      cells: [
        { fallback: 'flash', icon: 'hare.fill', label: 'Fastest solve', value: clock(stats.timeFastestMs) },
        {
          fallback: 'speedometer',
          icon: 'gauge.with.dots.needle.50percent',
          label: 'Average',
          value: clock(stats.timeAverageMs),
        },
        { fallback: 'time', icon: 'clock.fill', label: 'Total', value: duration(stats.timeTotalMs) },
        {
          fallback: 'stopwatch',
          icon: 'stopwatch.fill',
          label: 'Per move',
          value: perMove(stats.timePerMoveMs),
        },
      ],
      ...PLAYER_CARDS[1],
    },
    {
      cells: [
        {
          fallback: 'apps',
          icon: 'square.grid.3x3.fill',
          label: 'Moves',
          value: String(stats.movesPlayed),
        },
        { fallback: 'stats-chart', icon: 'percent', label: 'Solve rate', value: percent(stats.solveShare) },
        { fallback: 'close-circle', icon: 'xmark.circle.fill', label: 'Mistakes', value: String(stats.mistakes) },
        { fallback: 'flash', icon: 'bolt.fill', label: 'Hints', value: String(stats.hints) },
      ],
      ...PLAYER_CARDS[2],
    },
    {
      cells: [
        {
          fallback: 'refresh',
          icon: 'arrow.counterclockwise',
          label: 'Restarts',
          value: String(stats.restarts),
        },
        { fallback: 'resize', icon: 'ruler.fill', label: 'Longest', value: String(stats.longestGame) },
        { fallback: 'arrow-undo', icon: 'arrow.uturn.backward', label: 'Undos', value: String(stats.undos) },
        { fallback: 'remove-circle', icon: 'minus.circle.fill', label: 'Unsolved', value: String(stats.losses) },
      ],
      ...PLAYER_CARDS[3],
    },
  ];
}
