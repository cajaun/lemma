import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Path as SvgPath } from 'react-native-svg';

import { AnimatedView } from '@/components/shared/uniwind';
import { useSheetColors } from '@/hooks/use-sheet-colors';
import { boxOf, colOf, rowOf } from '@/utils/sudoku';

import { markBoardPrimed } from './board-primed';
import { CompletionWave, type Wave } from './completion-wave';
import { hexagonPath } from './hexagon';

type CellTone = 'given' | 'open' | 'peer' | 'same' | 'selected' | 'wrong';

const SELECTED_BORDER = 3;
const SELECTED_RADIUS = 7;

// the markers fade out as the sheet opens on the same curve as the Forkline pieces
const MARKER_FADE = { input: [0, 0.2, 0.7, 0.96, 1], output: [1, 0.85, 0.35, 0, 0] };
const DIGIT_FADE = { input: [0, 0.2, 0.78, 1], output: [0, 0.55, 1, 1] };

const Cell = memo(function Cell({
  background,
  borderColor,
  cell,
  label,
  onSelect,
  size,
}: {
  background: string;
  borderColor: string;
  cell: number;
  label: string;
  onSelect?: (cell: number) => void;
  size: number;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPressIn={onSelect ? () => onSelect(cell) : undefined}
      style={{
        backgroundColor: background,
        borderBottomWidth: rowOf(cell) === 8 ? 0 : 0.5,
        borderColor,
        borderRightWidth: colOf(cell) === 8 ? 0 : 0.5,
        height: size,
        width: size,
      }}
    />
  );
});

// the grid draws cells then digits then the closed card hexagons with the selection frame on top
export const SudokuBoard = memo(function SudokuBoard({
  activeDigit,
  aiCells,
  grid,
  marked,
  notes,
  onSelect,
  progress,
  puzzle,
  selected,
  size,
  solution,
  wave = null,
}: {
  activeDigit: number | null;
  // the cells the AI filled in a duel
  aiCells?: Record<string, 'you' | 'ai'>;
  grid: string;
  // the cells an AI claim points at while its tray is up
  marked?: number[];
  notes?: Record<string, string>;
  onSelect?: (cell: number) => void;
  progress: SharedValue<number>;
  puzzle: string;
  selected: number | null;
  size: number;
  solution: string;
  wave?: Wave | null;
}) {
  const { colors } = useSheetColors();
  const cellSize = size / 9;
  // the picked key wins and otherwise the selected cell's own digit lights its matches
  const highlight = activeDigit !== null ? String(activeDigit) : selected !== null ? grid[selected] : '0';

  const tones = useMemo(
    () =>
      Array.from({ length: 81 }, (_, cell): CellTone => {
        if (cell === selected) return 'selected';
        if (grid[cell] !== '0' && grid[cell] !== solution[cell]) return 'wrong';
        if (marked?.includes(cell)) return 'same';
        if (highlight !== '0' && grid[cell] === highlight) return 'same';
        if (
          selected !== null &&
          activeDigit === null &&
          (rowOf(cell) === rowOf(selected) || colOf(cell) === colOf(selected) || boxOf(cell) === boxOf(selected))
        )
          return 'peer';
        return puzzle[cell] === '0' ? 'open' : 'given';
      }),
    [activeDigit, grid, highlight, marked, puzzle, selected, solution],
  );

  // givens draw grey hexagons and the player's digits draw black ones like the two sides in Forkline
  const markers = useMemo(() => {
    const markerSize = Math.max(5, cellSize * 0.4);
    const inset = (cellSize - markerSize) / 2;
    const paths = { entry: '', given: '' };
    for (let cell = 0; cell < 81; cell += 1) {
      if (grid[cell] === '0') continue;
      const path = hexagonPath(colOf(cell) * cellSize + inset, rowOf(cell) * cellSize + inset, markerSize);
      if (puzzle[cell] !== '0') paths.given += path;
      else paths.entry += path;
    }
    return paths;
  }, [cellSize, grid, puzzle]);

  // a small hexagon in the top right corner marks each digit the AI placed
  const aiMarks = useMemo(() => {
    if (!aiCells) return '';
    const size = cellSize * 0.17;
    let path = '';
    for (const [key, owner] of Object.entries(aiCells)) {
      if (owner !== 'ai') continue;
      const cell = Number(key);
      path += hexagonPath(colOf(cell) * cellSize + cellSize - size - cellSize * 0.08, rowOf(cell) * cellSize + cellSize * 0.08, size);
    }
    return path;
  }, [aiCells, cellSize]);

  const markerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, MARKER_FADE.input, MARKER_FADE.output, Extrapolation.CLAMP),
  }));
  const digitStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, DIGIT_FADE.input, DIGIT_FADE.output, Extrapolation.CLAMP),
  }));

  const background = {
    given: colors.givenCell,
    open: colors.background,
    peer: colors.peerCell,
    same: colors.sameDigitCell,
    selected: colors.selectedCell,
    wrong: colors.wrongCell,
  };

  return (
    <View onLayout={markBoardPrimed} style={{ height: size, width: size }}>
      {Array.from({ length: 9 }, (_, row) => (
        <View key={row} style={{ flexDirection: 'row' }}>
          {Array.from({ length: 9 }, (_, col) => {
            const cell = row * 9 + col;
            return (
              <Cell
                key={cell}
                background={background[tones[cell]]}
                borderColor={colors.gridLine}
                cell={cell}
                label={`Row ${row + 1} column ${col + 1}${grid[cell] === '0' ? ' empty' : `, ${grid[cell]}`}`}
                onSelect={onSelect}
                size={cellSize}
              />
            );
          })}
        </View>
      ))}

      {/* the box lines sit over the cells so their width never shifts the grid */}
      {[1, 2].map(line => (
        <View
          key={`v${line}`}
          pointerEvents="none"
          style={[styles.line, { height: size, left: cellSize * 3 * line - 0.75, top: 0, width: 1.5 }, { backgroundColor: colors.boxLine }]}
        />
      ))}
      {[1, 2].map(line => (
        <View
          key={`h${line}`}
          pointerEvents="none"
          style={[styles.line, { height: 1.5, left: 0, top: cellSize * 3 * line - 0.75, width: size }, { backgroundColor: colors.boxLine }]}
        />
      ))}

      <AnimatedView pointerEvents="none" style={[StyleSheet.absoluteFill, digitStyle]}>
        {Array.from({ length: 81 }, (_, cell) => {
          const digit = grid[cell];
          const left = colOf(cell) * cellSize;
          const top = rowOf(cell) * cellSize;
          if (digit === '0') {
            const marks = notes?.[cell];
            if (!marks) return null;
            return (
              <View key={cell} style={{ flexDirection: 'row', flexWrap: 'wrap', height: cellSize, left, position: 'absolute', top, width: cellSize }}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(mark => (
                  <Text
                    key={mark}
                    allowFontScaling={false}
                    style={{
                      color: colors.noteText,
                      fontSize: cellSize * 0.24,
                      fontVariant: ['tabular-nums'],
                      fontWeight: '700',
                      height: cellSize / 3,
                      lineHeight: cellSize / 3,
                      textAlign: 'center',
                      width: cellSize / 3,
                    }}
                  >
                    {marks.includes(String(mark)) ? mark : ''}
                  </Text>
                ))}
              </View>
            );
          }
          const given = puzzle[cell] !== '0';
          const wrong = digit !== solution[cell];
          return (
            <Text
              key={cell}
              allowFontScaling={false}
              style={{
                color: wrong ? colors.wrongText : given ? colors.givenText : colors.entryText,
                fontSize: cellSize * 0.56,
                fontVariant: ['tabular-nums'],
                fontWeight: given ? '700' : '800',
                height: cellSize,
                left,
                lineHeight: cellSize,
                position: 'absolute',
                textAlign: 'center',
                top,
                width: cellSize,
              }}
            >
              {digit}
            </Text>
          );
        })}
      </AnimatedView>

      {aiMarks ? (
        <AnimatedView pointerEvents="none" style={[StyleSheet.absoluteFill, digitStyle]}>
          <Svg height={size} style={StyleSheet.absoluteFill} width={size}>
            <SvgPath d={aiMarks} fill={colors.pieceBlack} />
          </Svg>
        </AnimatedView>
      ) : null}

      <CompletionWave cellSize={cellSize} grid={grid} wave={wave} />

      <AnimatedView pointerEvents="none" style={[StyleSheet.absoluteFill, markerStyle]}>
        <Svg height={size} style={StyleSheet.absoluteFill} width={size}>
          <SvgPath d={markers.given} fill={colors.pieceWhite} />
          <SvgPath d={markers.entry} fill={colors.pieceBlack} />
        </Svg>
      </AnimatedView>

      {selected === null ? null : (
        <View
          pointerEvents="none"
          style={{
            borderColor: colors.boardBorder,
            borderCurve: 'continuous',
            borderRadius: SELECTED_RADIUS,
            borderWidth: SELECTED_BORDER,
            height: cellSize + 2,
            left: colOf(selected) * cellSize - 1,
            position: 'absolute',
            top: rowOf(selected) * cellSize - 1,
            width: cellSize + 2,
          }}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  line: { position: 'absolute' },
});
