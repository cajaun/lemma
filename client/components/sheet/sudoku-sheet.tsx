import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { StatusBar } from 'expo-status-bar';
import { Extrapolation, interpolate, useAnimatedStyle } from 'react-native-reanimated';
import type { ConfettiMethods } from 'react-native-fast-confetti';

import { TrayActivityWatcher } from '@/components/shared/tray-activity';
import { AnimatedView } from '@/components/shared/uniwind';
import { HINTS_PER_GAME } from '@/constants/game-rules';
import { SHEET_BACKDROP_FADE, SHEET_LAYOUT, SHEET_RESULT, SHEET_SHADOWS } from '@/constants/sheet';
import { useGameSelection } from '@/hooks/use-game-selection';
import { useLibraryLifecycle } from '@/hooks/use-library-lifecycle';
import { useSheetAnimation } from '@/hooks/use-sheet-animation';
import { useSheetColors } from '@/hooks/use-sheet-colors';
import { useWinCelebration } from '@/hooks/use-win-celebration';
import * as Haptics from '@/services/haptics';
import { gameActions, useGameLibrary } from '@/stores/games';
import { isEditable } from '@/stores/library/actions/play';
import { resultOf } from '@/utils/game-ending';
import { claimCells } from '@/utils/duel';
import { parseCell } from '@/utils/referee';
import { completedCells, finishedDigits, setCell } from '@/utils/sudoku';

import { Confetti } from './celebration/confetti';
import { LossTray } from './celebration/loss-tray';
import { resultBoardRect } from './celebration/result-layout';
import { ResultStats } from './celebration/result-stats';
import { ExpandingBoard } from './expanding-board';
import { HomeChrome } from './home-chrome';
import { OpenBottomControls } from './open-bottom-controls';
import { OpenControls } from './open-controls';
import { PreviewCard } from './preview-card';
import { PreviewTimer } from './preview-timer';
import { SheetStack } from './sheet-stack';
import { WAVE_DONE_MS, type Wave } from './sudoku/completion-wave';
import { BoardMeta } from './sudoku/board-meta';
import { DuelBar } from './sudoku/duel-bar';
import { NumberPad } from './sudoku/number-pad';

// the first pad row centres about 71 points under the board like the reference
const PAD_GAP = 36;

type InputState = { activeDigit: number | null; cell: number | null; gameId: string | null; notesOn: boolean };
const EMPTY_INPUT: InputState = { activeDigit: null, cell: null, gameId: null, notesOn: false };

export function SudokuSheet() {
  const { height, width } = useWindowDimensions();
  const { colors, isDark } = useSheetColors();
  const { addElapsed, days, gamesByDay, library, selectGame, selectedGame } = useGameLibrary();
  const { closeSheet, open, openSheet, progress, sheetStyle } = useSheetAnimation(height);
  const [trayOpen, setTrayOpen] = useState(false);
  const selection = useGameSelection({ library, onOpen: openSheet, selectGame, selectedGame });
  const { pendingGame, shownGame } = selection;

  useLibraryLifecycle(library?.onboardingComplete ?? false);

  const previewSize = Math.round(width * SHEET_LAYOUT.previewBoardRatio);
  const expandedSize = width * SHEET_LAYOUT.openBoardRatio - SHEET_LAYOUT.openBoardGutter * 2;
  const openCenterY = height * SHEET_LAYOUT.openBoardCenter;
  const playing = selectedGame?.status === 'active';
  const duel = selectedGame?.duel ?? null;
  // the duel bar takes the pad's place while a claim or ruling is up
  const [duelBusy, setDuelBusy] = useState(false);
  // a duel takes input only on the player's own turn
  const yourTurn = !duel || (duel.turn === 'you' && !duel.pending);
  const pendingClaim = duel?.pending?.claim ?? null;
  // the clock runs for an open game in play with no tray over it
  const clockRunning = open && !trayOpen && !pendingGame && playing;

  // the selected cell and the picked digit reset when the game changes
  const gameId = selectedGame?.id ?? null;
  const [input, setInput] = useState<InputState>({ ...EMPTY_INPUT, gameId });
  if (input.gameId !== gameId) setInput({ ...EMPTY_INPUT, gameId });
  const { activeDigit, cell: selectedCell, notesOn } = input.gameId === gameId ? input : EMPTY_INPUT;
  const setFor = useCallback(
    (next: Partial<InputState>) => setInput(current => ({ ...current, ...next, gameId })),
    [gameId],
  );

  const [wave, setWave] = useState<Wave | null>(null);
  // a right digit that finishes a row column or box sends a wave out from its cell
  const rippleFrom = useCallback(
    (cell: number) => {
      if (!selectedGame) return;
      const grid = setCell(selectedGame.grid, cell, selectedGame.solution[cell]);
      const cells = completedCells(grid, selectedGame.solution, cell);
      if (cells.length === 0 || grid === selectedGame.solution) return;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setWave({ cells, gameId: selectedGame.id, id: Date.now(), origin: cell });
    },
    [selectedGame],
  );
  // a wave plays once and clears so reopening the board or switching games never replays it
  useEffect(() => {
    if (!wave) return;
    const timer = setTimeout(() => setWave(current => (current?.id === wave.id ? null : current)), WAVE_DONE_MS);
    return () => clearTimeout(timer);
  }, [wave]);
  const enter = useCallback(
    (cell: number, digit: number) => {
      if (!selectedGame) return;
      const entry = gameActions.enterDigit(selectedGame.id, cell, digit);
      if (entry === 'wrong') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      else if (entry !== 'ignored') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (entry === 'correct') rippleFrom(cell);
    },
    [rippleFrom, selectedGame],
  );

  // a picked digit drops straight into an open cell and any other tap selects the cell
  const selectCell = useCallback(
    (cell: number) => {
      if (!selectedGame) return;
      const open = isEditable(selectedGame, cell) && selectedGame.grid[cell] === '0';
      if (activeDigit !== null && open) {
        if (notesOn) {
          if (gameActions.toggleNote(selectedGame.id, cell, activeDigit)) void Haptics.selectionAsync();
        } else enter(cell, activeDigit);
        return;
      }
      void Haptics.selectionAsync();
      const digit = selectedGame.grid[cell];
      setFor({ activeDigit: digit === '0' ? null : Number(digit), cell });
    },
    [activeDigit, enter, notesOn, selectedGame, setFor],
  );

  const confettiRef = useRef<ConfettiMethods | null>(null);
  const celebrate = useCallback(() => confettiRef.current?.restart(), []);
  const result = useWinCelebration(selectedGame, celebrate);
  const resultTop = resultBoardRect(width, height, expandedSize).top;

  // a selected open cell takes the digit and then the digit stays picked to show its matches
  const handleDigit = useCallback(
    (digit: number) => {
      if (!selectedGame) return;
      if (selectedCell !== null && isEditable(selectedGame, selectedCell)) {
        if (notesOn) {
          if (gameActions.toggleNote(selectedGame.id, selectedCell, digit)) void Haptics.selectionAsync();
          return;
        }
        enter(selectedCell, digit);
        setFor({ activeDigit: digit, cell: null });
        return;
      }
      void Haptics.selectionAsync();
      setFor({ activeDigit: activeDigit === digit ? null : digit, cell: null });
    },
    [activeDigit, enter, notesOn, selectedCell, selectedGame, setFor],
  );
  const toggleNotes = useCallback(() => {
    void Haptics.selectionAsync();
    setFor({ notesOn: !notesOn });
  }, [notesOn, setFor]);

  // the AI answers a beat after the player's move while the sheet is open
  const aiDue = open && playing && duel?.turn === 'ai' && !duel.pending;
  useEffect(() => {
    if (!aiDue || !gameId) return;
    const timer = setTimeout(() => gameActions.prepareAiMove(gameId), 650);
    return () => clearTimeout(timer);
  }, [aiDue, gameId]);
  // a finished AI move clears any selection the player left behind
  const lastOutcome = duel?.last?.id ?? null;
  const [seenOutcome, setSeenOutcome] = useState(lastOutcome);
  if (lastOutcome !== seenOutcome) {
    setSeenOutcome(lastOutcome);
    if (lastOutcome && (input.cell !== null || input.activeDigit !== null)) setInput(current => ({ ...current, activeDigit: null, cell: null }));
  }
  const marked = useMemo(() => (pendingClaim ? claimCells(pendingClaim) : undefined), [pendingClaim]);
  const claimCell = useMemo(() => {
    if (!pendingClaim) return null;
    try {
      return parseCell(pendingClaim.cell);
    } catch {
      return null;
    }
  }, [pendingClaim]);

  const hintsLeft = Math.max(0, HINTS_PER_GAME - (selectedGame?.hintsUsed ?? 0));
  const handleHint = useCallback(() => {
    if (!gameId) return;
    const cell = gameActions.revealHint(gameId);
    if (cell === null) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setFor({ activeDigit: null, cell });
    rippleFrom(cell);
  }, [gameId, rippleFrom, setFor]);

  const finished = useMemo(
    () => (selectedGame ? finishedDigits(selectedGame.grid, selectedGame.solution) : new Set<number>()),
    [selectedGame],
  );

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      SHEET_BACKDROP_FADE.input,
      SHEET_BACKDROP_FADE.output,
      Extrapolation.CLAMP,
    ),
  }));

  // the open sheet shows the game being opened while the closed card follows the strip
  const boardGame = open ? (pendingGame ?? selectedGame) : (shownGame ?? selectedGame);

  return (
    <View className="flex-1" style={{ backgroundColor: colors.appBackground }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <AnimatedView className="absolute inset-0" pointerEvents={open ? 'none' : 'auto'}>
        <HomeChrome
          days={days}
          gamesByDay={gamesByDay}
          onSelectGame={selection.showGame}
          progress={progress}
          selectedGameId={shownGame?.id ?? null}
        />
      </AnimatedView>

      <AnimatedView
        className="absolute inset-0"
        pointerEvents="none"
        style={[{ backgroundColor: colors.background }, backdropStyle]}
      />

      <SheetStack frameStyle={sheetStyle} />

      <AnimatedView
        className="absolute overflow-visible"
        style={[{ backgroundColor: colors.background, boxShadow: SHEET_SHADOWS.sheet }, sheetStyle]}
      >
        <PreviewCard
          dayKey={selection.shownDayKey}
          onClose={closeSheet}
          onOpen={selection.openShownGame}
          open={open}
          progress={progress}
        />
        <OpenControls onClose={closeSheet} open={open} progress={progress} />
        <OpenBottomControls
          hintEnabled={playing && !duel && hintsLeft > 0}
          hintsLeft={hintsLeft}
          hintThinking={false}
          onHint={handleHint}
          open={open}
          progress={progress}
        />
      </AnimatedView>

      <BoardMeta
        boardSize={expandedSize}
        closedTop={height * SHEET_LAYOUT.closedBoardCenter - expandedSize / 2}
        game={boardGame}
        left={(width - expandedSize) / 2}
        open={open}
        openTop={openCenterY - expandedSize / 2}
        previewSize={previewSize}
        progress={progress}
        result={result}
      />
      <ExpandingBoard
        activeDigit={pendingClaim ? null : activeDigit}
        boardInputEnabled={playing && yourTurn}
        boardSize={expandedSize}
        closedCenterY={height * SHEET_LAYOUT.closedBoardCenter}
        game={boardGame}
        onOpen={selection.openShownGame}
        onSelectCell={selectCell}
        open={open}
        openCenterY={openCenterY}
        previewSize={previewSize}
        progress={progress}
        result={result}
        resultGame={resultOf(shownGame) ? shownGame : null}
        marked={marked}
        resultTop={resultTop}
        selectedCell={claimCell ?? selectedCell}
        surfaceRevealed={resultOf(shownGame) !== null}
        wave={wave?.gameId === gameId ? wave : null}
      />
      {duel && playing ? (
        <DuelBar
          game={selectedGame}
          onBusyChange={setDuelBusy}
          open={open}
          progress={progress}
          top={openCenterY + expandedSize / 2 + PAD_GAP}
        />
      ) : null}
      <NumberPad
        activeDigit={activeDigit}
        finished={finished}
        away={duelBusy}
        hidden={!playing}
        notesOn={notesOn}
        onDigit={handleDigit}
        onToggleNotes={toggleNotes}
        open={open && yourTurn}
        progress={progress}
        top={openCenterY + expandedSize / 2 + PAD_GAP}
      />
      <PreviewTimer
        elapsedMs={shownGame?.elapsedMs ?? 0}
        gameId={selectedGame?.id ?? null}
        height={height}
        onCommitElapsed={addElapsed}
        progress={progress}
        running={clockRunning}
      />

      <ResultStats
        game={resultOf(selectedGame) ? selectedGame : null}
        progress={progress}
        result={result}
        top={height * SHEET_RESULT.statsTop}
      />
      <Confetti ref={confettiRef} />
      <LossTray game={selectedGame} />


      <TrayActivityWatcher onChange={setTrayOpen} />
    </View>
  );
}
