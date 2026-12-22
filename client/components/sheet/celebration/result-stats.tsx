import { memo } from 'react';
import { Text, View } from 'react-native';

import Animated, { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { SfSymbol, type SymbolFallback, type SymbolName } from '@/components/shared/sf-symbol';
import { HINTS_PER_GAME } from '@/constants/game-rules';
import { useSheetColors } from '@/hooks/use-sheet-colors';
import type { GameSummary } from '@/types/games';
import { formatElapsed } from '@/utils/days';
import { DIFFICULTY_LABELS, emptyCount } from '@/utils/sudoku';

import { RESULT_OPEN_RANGE } from './result-layout';

type Stat = { fallback: SymbolFallback; icon: SymbolName; label: string; value: string };

function statsOf(game: GameSummary): Stat[] {
  // a duel shows the score and how the challenges went
  if (game.duel) {
    const { ai, caught, missed, wrongCalls, you } = game.duel;
    return [
      { fallback: 'person-outline', icon: 'person', label: 'You', value: String(you) },
      { fallback: 'sparkles-outline', icon: 'sparkles', label: 'AI', value: String(ai) },
      { fallback: 'time-outline', icon: 'clock', label: 'Time', value: formatElapsed(game.elapsedMs) },
      { fallback: 'hand-left-outline', icon: 'hand.raised', label: 'Caught', value: String(caught) },
      { fallback: 'eye-off-outline', icon: 'eye.slash', label: 'Missed', value: String(missed) },
      { fallback: 'close-circle-outline', icon: 'xmark.circle', label: 'Bad calls', value: String(wrongCalls) },
    ];
  }
  return [
    { fallback: 'time-outline', icon: 'clock', label: 'Time', value: formatElapsed(game.elapsedMs) },
    { fallback: 'close-circle-outline', icon: 'xmark.circle', label: 'Mistakes', value: String(game.mistakes) },
    {
      fallback: 'flash-outline',
      icon: 'bolt',
      label: 'Hints',
      value: `${game.hintsUsed ?? 0}/${HINTS_PER_GAME}`,
    },
    {
      fallback: 'arrow-undo-outline',
      icon: 'arrow.uturn.backward',
      label: 'Undos',
      value: String(game.undoCount ?? 0),
    },
    { fallback: 'grid-outline', icon: 'square.grid.3x3', label: 'Cells', value: String(emptyCount(game.puzzle)) },
    {
      fallback: 'speedometer-outline',
      icon: 'gauge.with.dots.needle.50percent',
      label: 'Level',
      value: DIFFICULTY_LABELS[game.config.difficulty ?? 'easy'],
    },
  ];
}

function StatCell({ stat }: { stat: Stat }) {
  const { colors } = useSheetColors();
  return (
    <View style={{ alignItems: 'center', gap: 4, width: '33.33%' }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
        <SfSymbol fallback={stat.fallback} name={stat.icon} size={12} tintColor={colors.mutedText} />
        <Text style={{ color: colors.mutedText, fontSize: 13, fontWeight: '600' }}>{stat.label}</Text>
      </View>
      <Text
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        numberOfLines={1}
        style={{
          alignSelf: 'stretch',
          color: colors.text,
          fontSize: 24,
          fontVariant: ['tabular-nums'],
          fontWeight: '800',
          paddingHorizontal: 4,
          textAlign: 'center',
        }}
      >
        {stat.value}
      </Text>
    </View>
  );
}

// the stats grow in the way the bottom buttons do when the sheet opens
export const ResultStats = memo(function ResultStats({
  game,
  progress,
  result,
  top,
}: {
  game: GameSummary | null;
  progress: SharedValue<number>;
  result: SharedValue<number>;
  top: number;
}) {
  const style = useAnimatedStyle(() => {
    const shown =
      interpolate(result.value, [0.5, 1], [0, 1], Extrapolation.CLAMP) *
      interpolate(progress.value, RESULT_OPEN_RANGE, [0, 1], Extrapolation.CLAMP);
    return {
      opacity: interpolate(shown, [0, 0.6, 1], [0, 0.75, 1]),
      transform: [
        { translateY: interpolate(shown, [0, 1], [8, 0]) },
        { scale: interpolate(shown, [0, 1], [0.92, 1]) },
      ],
    };
  });

  if (!game) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          flexDirection: 'row',
          flexWrap: 'wrap',
          left: 24,
          position: 'absolute',
          right: 24,
          rowGap: 20,
          top,
          zIndex: 3,
        },
        style,
      ]}
    >
      {statsOf(game).map(stat => (
        <StatCell key={stat.label} stat={stat} />
      ))}
    </Animated.View>
  );
});
