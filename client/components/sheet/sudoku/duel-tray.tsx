import { memo, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { Tray, useTrayNavigation, useTrayNavigationState } from 'react-native-morpheus';
import { TRAY_HEADER_CONTENT_HEIGHT } from 'react-native-morpheus/constants';

import { SfSymbol } from '@/components/shared/sf-symbol';
import { trayText } from '@/components/shared/tokens';
import { ConfirmHeader } from '@/components/trays/shared/confirm-tray';
import { TrayButton } from '@/components/trays/shared/tray-button';
import { TRAY_STEP_OPTIONS } from '@/components/trays/shared/tray-style';
import { useSheetColors } from '@/hooks/use-sheet-colors';
import * as Haptics from '@/services/haptics';
import { gameActions } from '@/stores/games';
import type { DuelOutcome, GameSummary } from '@/types/games';
import { TECHNIQUE_LABELS, describeStep } from '@/utils/duel';
import type { Claim } from '@/utils/referee';

const RULING_STEP = 1;

// opens on each new AI claim and treats a dismissed tray as a pass
function Presenter({ game }: { game: GameSummary | null }) {
  const { open } = useTrayNavigation();
  const active = useTrayNavigationState(state => state.isActive);
  const pendingId = game?.duel?.pending?.id ?? null;
  const shownRef = useRef<string | null>(null);
  const wasActive = useRef(false);

  useEffect(() => {
    if (pendingId && shownRef.current !== pendingId) {
      shownRef.current = pendingId;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      open();
    }
  }, [open, pendingId]);

  useEffect(() => {
    if (wasActive.current && !active && game && game.duel?.pending?.id === shownRef.current) {
      gameActions.resolveAiMove(game.id, 'pass');
    }
    wasActive.current = active;
  }, [active, game]);

  return null;
}

function Score({ game }: { game: GameSummary | null }) {
  const { colors } = useSheetColors();
  if (!game?.duel) return null;
  return (
    <Text className="font-semibold" style={[trayText.Title3, { color: colors.mutedText }]}>
      You {game.duel.you} · AI {game.duel.ai}
    </Text>
  );
}

function ClaimBody({ claim, game }: { claim: Claim | null; game: GameSummary | null }) {
  const { colors } = useSheetColors();
  if (!claim) return <Tray.Body>{null}</Tray.Body>;
  const last = claim.steps[claim.steps.length - 1];
  return (
    <Tray.Body style={{ paddingHorizontal: 0 }}>
      <View style={{ height: 68, justifyContent: 'center', marginTop: -TRAY_HEADER_CONTENT_HEIGHT, paddingHorizontal: 28 }}>
        <SfSymbol fallback="sparkles-outline" name="sparkles" size={48} tintColor={colors.mutedText} weight="regular" />
      </View>
      <Tray.Section style={{ gap: 12, paddingHorizontal: 28 }}>
        <Score game={game} />
        <Text className="font-semibold" style={[trayText.LargeTitle, { color: colors.text }]}>
          AI plays {claim.digit} in {claim.cell}
        </Text>
        <Text className="font-semibold" style={[trayText.Title3, { color: colors.text }]}>
          {last ? TECHNIQUE_LABELS[last.technique] ?? 'Unknown technique' : ''}
        </Text>
        <View style={{ gap: 8 }}>
          {claim.steps.map((step, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <Text className="font-semibold" style={[trayText.Title3, { color: colors.mutedText, width: 18 }]}>
                {i + 1}
              </Text>
              <Text className="font-medium" style={[trayText.Title3, { color: colors.mutedText, flex: 1 }]}>
                {describeStep(step)}
              </Text>
            </View>
          ))}
        </View>
      </Tray.Section>
    </Tray.Body>
  );
}

// the ruling names the step that broke so the player learns what to look for
function rulingCopy(outcome: DuelOutcome) {
  const holds = outcome.verdict === 'valid';
  const broke =
    outcome.failedStep !== null ? `Step ${outcome.failedStep + 1} does not hold: ${outcome.detail ?? ''}` : outcome.detail ?? '';
  const offBoard = outcome.placed ? '' : '. The digit was wrong so it stays off the board';
  if (outcome.choice === 'challenge') {
    return holds
      ? { body: 'Every step holds. The AI keeps its point and you lose one', icon: 'checkmark.seal' as const, title: 'It checks out' }
      : { body: `${broke}${offBoard}. You get 2 points`, icon: 'hand.raised.fill' as const, title: 'Caught it' };
  }
  return holds
    ? { body: 'Every step holds. The AI gets a point', icon: 'checkmark.seal' as const, title: 'Fair move' }
    : { body: `${broke}${offBoard}. The AI gets a point`, icon: 'eye.slash' as const, title: 'The bluff got through' };
}

function RulingBody({ game, outcome }: { game: GameSummary | null; outcome: DuelOutcome | null }) {
  const { colors } = useSheetColors();
  if (!outcome) return <Tray.Body>{null}</Tray.Body>;
  const copy = rulingCopy(outcome);
  return (
    <Tray.Body style={{ paddingHorizontal: 0 }}>
      <View style={{ height: 68, justifyContent: 'center', marginTop: -TRAY_HEADER_CONTENT_HEIGHT, paddingHorizontal: 28 }}>
        <SfSymbol fallback="ribbon-outline" name={copy.icon} size={48} tintColor={colors.mutedText} weight="regular" />
      </View>
      <Tray.Section style={{ gap: 12, paddingHorizontal: 28 }}>
        <Score game={game} />
        <Text className="font-semibold" style={[trayText.LargeTitle, { color: colors.text }]}>
          {copy.title}
        </Text>
        <Text className="font-medium" style={[trayText.Title3, { color: colors.mutedText }]}>
          {copy.body}
        </Text>
      </Tray.Section>
    </Tray.Body>
  );
}

function Footer({ game, onOutcome }: { game: GameSummary | null; onOutcome: (outcome: DuelOutcome) => void }) {
  const { close, next } = useTrayNavigation();
  const index = useTrayNavigationState(state => (state.isActive ? state.index : -1));
  const decide = (choice: 'pass' | 'challenge') => {
    if (!game) return;
    const outcome = gameActions.resolveAiMove(game.id, choice);
    if (!outcome) return close();
    const holds = outcome.verdict === 'valid';
    const good = choice === 'challenge' ? !holds : holds;
    void Haptics.notificationAsync(good ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    onOutcome(outcome);
    next();
  };

  return (
    <Tray.Footer style={{ width: '100%' }}>
      {index >= RULING_STEP ? (
        <TrayButton label="Continue" onPress={close} style={{ width: '100%' }} tone="primary" />
      ) : (
        <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
          <TrayButton label="Pass" onPress={() => decide('pass')} style={{ flex: 1 }} />
          <TrayButton label="Challenge" onPress={() => decide('challenge')} style={{ flex: 1 }} tone="primary" />
        </View>
      )}
    </Tray.Footer>
  );
}

// the AI's claim on one step and the referee's ruling on the next
export const DuelTray = memo(function DuelTray({ game }: { game: GameSummary | null }) {
  const pending = game?.duel?.pending?.claim ?? null;
  // the claim and ruling stay on screen while the tray closes after the store has moved on
  const [shownClaim, setShownClaim] = useState<Claim | null>(pending);
  if (pending && pending !== shownClaim) setShownClaim(pending);
  const [outcome, setOutcome] = useState<DuelOutcome | null>(null);

  return (
    <Tray.Root footer={<Footer game={game} onOutcome={setOutcome} />} stepOptions={TRAY_STEP_OPTIONS}>
      <Presenter game={game} />
      <Tray.Step key="claim">
        <ConfirmHeader />
        <ClaimBody claim={shownClaim} game={game} />
      </Tray.Step>
      <Tray.Step key="ruling">
        <ConfirmHeader />
        <RulingBody game={game} outcome={outcome} />
      </Tray.Step>
    </Tray.Root>
  );
});
