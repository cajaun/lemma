import { memo } from 'react';
import { Text, View } from 'react-native';

import { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { AnimatedView } from '@/components/shared/uniwind';
import { useSheetColors } from '@/hooks/use-sheet-colors';
import type { GameSummary } from '@/types/games';
import { DIFFICULTY_LABELS } from '@/utils/sudoku';

export const META_HEIGHT = 32;
const META_GAP = 4;

// the level pill and the duel score slide up from behind the board as the sheet opens, like Forkline's capture trays
export const BoardMeta = memo(function BoardMeta({
  boardSize,
  closedTop,
  game,
  left,
  open,
  openTop,
  previewSize,
  progress,
  result,
}: {
  boardSize: number;
  closedTop: number;
  game: GameSummary | null;
  left: number;
  open: boolean;
  openTop: number;
  previewSize: number;
  progress: SharedValue<number>;
  result: SharedValue<number>;
}) {
  const { colors } = useSheetColors();
  const openY = openTop - META_HEIGHT - META_GAP;
  // closed, the strip waits behind the middle of the small board where nothing shows it
  const closedY = closedTop + boardSize / 2 - META_HEIGHT / 2;
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.4, 1], [0, 0, 1], Extrapolation.CLAMP) * (1 - result.value),
    transform: [{ translateY: interpolate(progress.value, [0, 1], [closedY, openY], Extrapolation.CLAMP) - openY }],
  }));

  if (!game) return null;
  const duel = game.duel;
  const level = DIFFICULTY_LABELS[game.config.difficulty ?? 'easy'];

  return (
    <AnimatedView
      className="absolute z-1"
      pointerEvents="none"
      style={[{ height: META_HEIGHT, left, top: openY, width: boardSize }, style]}
    >
      <View style={{ alignItems: 'center', flex: 1, flexDirection: 'row', justifyContent: 'center' }}>
        <View
          accessibilityLabel={`Level ${level}`}
          style={{ backgroundColor: colors.controlBackground, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 5 }}
        >
          <Text allowFontScaling={false} style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>
            {level}
          </Text>
        </View>
        {duel ? (
          <Text
            accessibilityLabel={`You ${duel.you}, AI ${duel.ai}`}
            allowFontScaling={false}
            style={{ color: colors.text, fontSize: 16, fontVariant: ['tabular-nums'], fontWeight: '800', position: 'absolute', right: 4 }}
          >
            You {duel.you} · AI {duel.ai}
          </Text>
        ) : null}
      </View>
    </AnimatedView>
  );
});
