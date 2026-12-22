import { memo, useLayoutEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { AnimatedView } from '@/components/shared/uniwind';
import type { GameSummary } from '@/types/games';

import { ResultBadge } from './celebration/result-badge';
import { BoardOutline } from './expanding/board-outline';
import { PlayButton } from './expanding/play-button';
import { useBoardMotion } from './expanding/use-board-motion';
import type { Wave } from './sudoku/completion-wave';
import { SudokuBoard } from './sudoku/sudoku-board';

// the board lives outside the sheet in screen space so the sheet frame cannot offset it
export const ExpandingBoard = memo(function ExpandingBoard({
  activeDigit,
  marked,
  boardInputEnabled = true,
  boardSize,
  closedCenterY,
  game,
  onOpen,
  onSelectCell,
  open,
  openCenterY,
  previewSize,
  progress,
  result,
  resultGame = null,
  resultTop,
  selectedCell,
  surfaceRevealed = false,
  wave = null,
}: {
  activeDigit: number | null;
  marked?: number[];
  boardInputEnabled?: boolean;
  boardSize: number;
  closedCenterY: number;
  game: GameSummary | null;
  onOpen: () => void;
  onSelectCell: (cell: number) => void;
  open: boolean;
  openCenterY: number;
  previewSize: number;
  progress: SharedValue<number>;
  result: SharedValue<number>;
  resultGame?: GameSummary | null;
  resultTop: number;
  selectedCell: number | null;
  surfaceRevealed?: boolean;
  wave?: Wave | null;
}) {
  const { width } = useWindowDimensions();
  const left = (width - boardSize) / 2;
  const closedTop = closedCenterY - boardSize / 2;
  const openTop = openCenterY - boardSize / 2;
  // a game switch swaps the Play button and the win badge in the same frame as the grid
  const reveal = useSharedValue(surfaceRevealed ? 1 : 0);
  useLayoutEffect(() => {
    reveal.set(surfaceRevealed ? 1 : 0);
  }, [reveal, surfaceRevealed]);
  const motion = useBoardMotion({
    boardSize,
    closedTop,
    openTop,
    previewSize,
    progress,
    result,
    resultTop,
  });

  const boardStyle = useAnimatedStyle(() => ({
    borderRadius: motion.radius.value,
    transform: [
      { translateX: motion.translate.value.x },
      { translateY: motion.translate.value.y },
      { scale: motion.scale.value },
    ],
  }));
  // the badge keeps the last won game while it fades out
  const [lastResultGame, setLastResultGame] = useState(resultGame);
  if (resultGame && resultGame !== lastResultGame) setLastResultGame(resultGame);

  // the continuous curve matches the outline so the cells never peek past its corners
  const openRect = {
    borderCurve: 'continuous' as const,
    height: boardSize,
    left,
    top: openTop,
    width: boardSize,
  };

  return (
    <>
      <AnimatedView
        className="absolute z-2 overflow-hidden"
        pointerEvents={open && boardInputEnabled ? 'auto' : 'none'}
        style={[openRect, boardStyle]}
      >
        {game ? (
          <SudokuBoard
            // the closed card shows a clean grid with no selection
            activeDigit={open ? activeDigit : null}
            aiCells={game.duel?.owners}
            grid={game.grid}
            marked={open ? marked : undefined}
            notes={game.notes}
            onSelect={onSelectCell}
            progress={progress}
            puzzle={game.puzzle}
            selected={open ? selectedCell : null}
            size={boardSize}
            solution={game.solution}
            wave={open ? wave : null}
          />
        ) : null}
      </AnimatedView>
      <PlayButton
        hidden={surfaceRevealed}
        left={left}
        reveal={reveal}
        motion={motion}
        onPress={onOpen}
        open={open}
        progress={progress}
        size={boardSize}
        top={openTop}
      />
      <BoardOutline left={left} motion={motion} progress={progress} size={boardSize} top={openTop} />
      <ResultBadge
        boardSize={boardSize}
        game={resultGame ?? lastResultGame}
        left={left}
        motion={motion}
        progress={progress}
        result={result}
        reveal={reveal}
        top={openTop}
      />
    </>
  );
});
