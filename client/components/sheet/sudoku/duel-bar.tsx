import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';

import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

import { AnimatedView } from '@/components/shared/uniwind';
import { TrayButton } from '@/components/trays/shared/tray-button';
import { useSheetColors } from '@/hooks/use-sheet-colors';
import * as Haptics from '@/services/haptics';
import { gameActions } from '@/stores/games';
import type { DuelOutcome, GameSummary } from '@/types/games';
import { explainRuling, summarizeClaim } from '@/utils/duel';
import type { Claim } from '@/utils/referee';

import { SLIDE_SPRING, padFrame } from './number-pad';

// the ruling stays up long enough to read the reason before the number pad comes back
const RULING_MS = 4000;
const VERDICT_ORANGE = '#FC6002';

const titleStyle = { fontSize: 22, fontWeight: '800' as const };
const bodyStyle = { fontSize: 15, fontWeight: '600' as const, lineHeight: 20 };
const metaStyle = { fontSize: 15, fontWeight: '700' as const };

// pages of the duel: the pad, then the claim, then the ruling, all sliding sideways like one horizontal list
export const DuelBar = memo(function DuelBar({
  game,
  onBusyChange,
  open,
  progress,
  top,
}: {
  game: GameSummary | null;
  onBusyChange: (busy: boolean) => void;
  open: boolean;
  progress: SharedValue<number>;
  top: number;
}) {
  const { colors } = useSheetColors();
  const { width: screenWidth } = useWindowDimensions();
  const frame = padFrame(screenWidth);
  const duel = game?.duel ?? null;
  const pending = duel?.pending ?? null;
  const last = duel?.last ?? null;

  // the latest ruling shows until its timer runs out or the player taps it away
  const [shownId, setShownId] = useState<string | null>(null);
  const [seenId, setSeenId] = useState<string | null>(last?.id ?? null);
  if ((last?.id ?? null) !== seenId) {
    setSeenId(last?.id ?? null);
    if (last) setShownId(last.id);
  }
  const ruling = last && shownId === last.id && !pending ? last : null;
  useEffect(() => {
    if (!ruling) return;
    const timer = setTimeout(() => setShownId(null), RULING_MS);
    return () => clearTimeout(timer);
  }, [ruling]);

  const busy = Boolean(pending || ruling);
  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);
  // a finished game drops the bar so the pad is free for the next one
  useEffect(() => () => onBusyChange(false), [onBusyChange]);

  // what each page draws, kept after it clears so it stays on screen while it slides away
  const kept = useRef<{ claim: Claim | null; ruling: DuelOutcome | null }>({ claim: null, ruling: null });
  if (pending) kept.current = { claim: pending.claim, ruling: null };
  else if (ruling) kept.current = { claim: ruling.claim, ruling };
  const { claim, ruling: shownRuling } = kept.current;

  // the bar slides in from the right over the pad, then the ruling slides in over the claim
  const page = useSharedValue(busy ? 1 : 0);
  const stage = useSharedValue(ruling ? 1 : 0);
  useEffect(() => {
    page.set(withSpring(busy ? 1 : 0, SLIDE_SPRING));
  }, [busy, page]);
  useEffect(() => {
    // a new claim starts on its own page while the bar is still off screen
    if (pending) stage.set(0);
    else if (ruling) stage.set(withSpring(1, SLIDE_SPRING));
  }, [pending, ruling, stage]);

  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.55, 0.82, 1], [0, 0.75, 1], Extrapolation.CLAMP),
    transform: [{ translateX: (1 - page.value) * screenWidth }],
  }));
  // once the ruling is fully in, the claim hides so it cannot ride back into view as the bar leaves
  const claimStyle = useAnimatedStyle(() => ({
    opacity: stage.value >= 0.999 ? 0 : 1,
    transform: [{ translateX: -stage.value * screenWidth }],
  }));
  const rulingStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - stage.value) * screenWidth }] }));

  if (!game || !duel || !claim) return null;

  const decide = (choice: 'pass' | 'challenge') => {
    const outcome = gameActions.resolveAiMove(game.id, choice);
    if (!outcome) return;
    const holds = outcome.verdict === 'valid';
    const good = choice === 'challenge' ? !holds : holds;
    void Haptics.notificationAsync(good ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  };

  const page2 = shownRuling ? explainRuling(shownRuling) : null;
  const pageBox = { height: frame.height, justifyContent: 'center' as const, left: 0, paddingHorizontal: 8, position: 'absolute' as const, top: 0, width: frame.width };

  return (
    <AnimatedView
      className="absolute z-5"
      pointerEvents={open && busy ? 'box-none' : 'none'}
      // the same box as the number pad
      style={[{ height: frame.height, left: frame.left, top, width: frame.width }, barStyle]}
    >
      <Animated.View pointerEvents={pending ? 'box-none' : 'none'} style={[pageBox, { gap: 10 }, claimStyle]}>
        <Text allowFontScaling={false} style={[titleStyle, { color: colors.text }]}>
          AI: {claim.digit} in {claim.cell}
        </Text>
        <Text allowFontScaling={false} numberOfLines={2} style={[bodyStyle, { color: colors.mutedText }]}>
          {summarizeClaim(claim)}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TrayButton label="Pass" onPress={() => decide('pass')} style={{ flex: 1 }} />
          <TrayButton label="Challenge" onPress={() => decide('challenge')} style={{ flex: 1 }} tone="primary" />
        </View>
      </Animated.View>

      {page2 ? (
        <Animated.View pointerEvents={ruling ? 'auto' : 'none'} style={[pageBox, rulingStyle]}>
          <Pressable accessibilityLabel="Dismiss ruling" onPress={() => setShownId(null)} style={{ gap: 6 }}>
            <View style={{ alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text allowFontScaling={false} style={[titleStyle, { color: colors.text }]}>
                {page2.title}
              </Text>
              <Text allowFontScaling={false} style={[metaStyle, { color: colors.text }]}>
                {page2.delta}
              </Text>
            </View>
            {/* the verdict on the reasoning, then the reason in board terms */}
            <Text allowFontScaling={false} numberOfLines={1} style={[metaStyle, { color: page2.verdict.startsWith('Every') ? colors.text : VERDICT_ORANGE }]}>
              {page2.verdict.startsWith('Every') ? '✓ ' : '✗ '}
              {page2.verdict}
            </Text>
            <Text allowFontScaling={false} numberOfLines={3} style={[bodyStyle, { color: colors.mutedText }]}>
              {page2.why}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </AnimatedView>
  );
});
