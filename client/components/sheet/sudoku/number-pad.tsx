import { memo, useEffect } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';

import { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { PressableScale } from '@/components/shared/pressable-scale';
import { AnimatedView } from '@/components/shared/uniwind';
import { roundButtonStyle } from '@/components/trays/shared/tray-style';
import { useSheetColors } from '@/hooks/use-sheet-colors';

import { NotesIcon } from './notes-icon';

const ROWS = [
  [1, 2, 3, 4, 5],
  [6, 7, 8, 9, 0],
];

// sizes measured off the reference on a 390 point wide screen
const REFERENCE_WIDTH = 390;
const SLOT = 71;
export const PAD_ROW = 70;
const DIGIT_SIZE = 32;
const ACTIVE_SIZE = 51;
const ACTIVE_DIGIT_SIZE = 26;
const NOTES_SIZE = 55;
// the pad and the duel bar page sideways together like a horizontal list
export const SLIDE_SPRING = { damping: 500, mass: 3, overshootClamping: true, stiffness: 1000 };

// the box the pad fills, which the duel bar takes over exactly
export function padFrame(screenWidth: number) {
  const k = Math.min(1.1, screenWidth / REFERENCE_WIDTH);
  const width = SLOT * k * 5;
  return { height: PAD_ROW * k * 2, left: (screenWidth - width) / 2, width };
}

// two rows of digits with the notes toggle in the last slot
export const NumberPad = memo(function NumberPad({
  activeDigit,
  away = false,
  finished,
  hidden,
  notesOn,
  onDigit,
  onToggleNotes,
  open,
  progress,
  top,
}: {
  activeDigit: number | null;
  away?: boolean;
  finished: Set<number>;
  hidden: boolean;
  notesOn: boolean;
  onDigit: (digit: number) => void;
  onToggleNotes: () => void;
  open: boolean;
  progress: SharedValue<number>;
  top: number;
}) {
  const { colors } = useSheetColors();
  const { width } = useWindowDimensions();
  const k = Math.min(1.1, width / REFERENCE_WIDTH);
  const slot = SLOT * k;
  const row = PAD_ROW * k;
  const slide = useSharedValue(away ? 1 : 0);
  useEffect(() => {
    slide.set(withSpring(away ? 1 : 0, SLIDE_SPRING));
  }, [away, slide]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.55, 0.82, 1], [0, 0.75, 1], Extrapolation.CLAMP),
    transform: [
      { translateX: -slide.value * width },
      { scale: interpolate(progress.value, [0, 1], [0.6, 1], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <AnimatedView
      className="absolute z-4"
      pointerEvents={open && !hidden && !away ? 'auto' : 'none'}
      style={[{ left: (width - slot * 5) / 2, top, width: slot * 5 }, style]}
    >
      {/* a finished game hides the pad */}
      <View style={{ opacity: hidden ? 0 : 1 }}>
        {ROWS.map(digits => (
          <View key={digits.join('')} style={{ flexDirection: 'row', height: row }}>
            {digits.map(digit => {
              if (digit === 0) {
                return (
                  <View key="notes" style={{ alignItems: 'center', justifyContent: 'center', width: slot }}>
                    <PressableScale
                      accessibilityLabel={notesOn ? 'Notes on' : 'Notes off'}
                      onPress={onToggleNotes}
                      style={roundButtonStyle(NOTES_SIZE * k, notesOn ? colors.text : colors.controlBackground)}
                    >
                      <NotesIcon
                        background={notesOn ? colors.text : colors.controlBackground}
                        color={notesOn ? colors.background : colors.icon}
                        off={!notesOn}
                        size={26 * k}
                      />
                    </PressableScale>
                  </View>
                );
              }
              const done = finished.has(digit);
              const active = activeDigit === digit && !done;
              return (
                <PressableScale
                  key={digit}
                  accessibilityLabel={`${digit}${active ? ', selected' : ''}`}
                  onPress={done ? undefined : () => onDigit(digit)}
                  style={{ alignItems: 'center', height: row, justifyContent: 'center', width: slot }}
                >
                  {/* the picked digit sits in a black circle */}
                  <View style={roundButtonStyle(ACTIVE_SIZE * k, active ? colors.text : 'transparent')}>
                    <Text
                      allowFontScaling={false}
                      style={{
                        color: active ? colors.background : colors.text,
                        fontSize: (active ? ACTIVE_DIGIT_SIZE : DIGIT_SIZE) * k,
                        fontVariant: ['tabular-nums'],
                        fontWeight: '800',
                        opacity: done ? 0.15 : 1,
                      }}
                    >
                      {digit}
                    </Text>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        ))}
      </View>
    </AnimatedView>
  );
});
