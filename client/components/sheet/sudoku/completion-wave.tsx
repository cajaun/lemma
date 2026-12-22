import { memo, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AnimatedView } from '@/components/shared/uniwind';
import { useSheetColors } from '@/hooks/use-sheet-colors';
import { cellDistance, colOf, rowOf } from '@/utils/sudoku';

export type Wave = { cells: number[]; gameId: string; id: number; origin: number };

// long enough for the farthest cell to finish so the wave can be cleared after it
export const WAVE_DONE_MS = 1600;

const STEP_MS = 45;
const RISE_MS = 140;
const FALL_MS = 420;
const FLASH = 0.16;
const POP = 1.28;

// one cell flashes and its digit pops once the wave reaches it
function WaveCell({ cell, delay, digit, size }: { cell: number; delay: number; digit: string; size: number }) {
  const { colors } = useSheetColors();
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withDelay(
        delay,
        withSequence(
          withTiming(1, { duration: RISE_MS, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: FALL_MS, easing: Easing.inOut(Easing.quad) }),
        ),
      ),
    );
  }, [delay, t]);
  const flashStyle = useAnimatedStyle(() => ({ opacity: t.value * FLASH }));
  const digitStyle = useAnimatedStyle(() => ({
    opacity: t.value > 0.01 ? 1 : 0,
    transform: [{ scale: 1 + (POP - 1) * t.value }],
  }));

  return (
    <View style={{ height: size, left: colOf(cell) * size, position: 'absolute', top: rowOf(cell) * size, width: size }}>
      <AnimatedView style={[StyleSheet.absoluteFill, { backgroundColor: colors.text }, flashStyle]} />
      <AnimatedView style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, digitStyle]}>
        <Text
          allowFontScaling={false}
          style={{ color: colors.entryText, fontSize: size * 0.56, fontVariant: ['tabular-nums'], fontWeight: '800' }}
        >
          {digit}
        </Text>
      </AnimatedView>
    </View>
  );
}

// a finished row column or box ripples out from the cell that finished it
export const CompletionWave = memo(function CompletionWave({
  cellSize,
  grid,
  wave,
}: {
  cellSize: number;
  grid: string;
  wave: Wave | null;
}) {
  if (!wave) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {wave.cells.filter(cell => grid[cell] !== '0').map(cell => (
        <WaveCell
          key={`${wave.id}-${cell}`}
          cell={cell}
          delay={cellDistance(cell, wave.origin) * STEP_MS}
          digit={grid[cell]}
          size={cellSize}
        />
      ))}
    </View>
  );
});
