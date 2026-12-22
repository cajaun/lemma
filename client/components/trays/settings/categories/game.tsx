import { Tray, useTrayNavigation, useTrayNavigationState } from 'react-native-morpheus';

import { useKingImages } from '@/components/trays/shared/king-images';
import { OptionGrid, OptionLink, OptionTile } from '@/components/trays/shared/option-ui';

import type { GameConfig } from '@/types/games';

import { AGENT_OPTIONS, DIFFICULTY_OPTIONS, GAME_MODE_OPTIONS, HUMAN_COLOR_OPTIONS, MODE_OPTIONS, SETTINGS_STEP_INDEX } from '../constants';
import type { GameSettings } from '../types';

export type GameOptionsProps = GameSettings & {
  difficulty: GameConfig['difficulty'];
  mode: NonNullable<GameConfig['mode']>;
  modeLocked?: boolean;
  onChange: (changes: Partial<GameConfig>) => void;
};

const labelOf = <T extends { label: string; value: string }>(options: readonly T[], value: string) =>
  options.find(option => option.value === value)?.label;

// Mode and Difficulty each open a step of their own like the Appearance choices
export function GameOptions({ difficulty, mode }: GameOptionsProps) {
  const { next } = useTrayNavigation();
  const index = useTrayNavigationState(state => state.index);
  const openStep = (targetStep: number) => {
    for (let step = index; step < targetStep; step += 1) next();
  };

  return (
    <Tray.Body>
      <Tray.Section style={{ gap: 10 }}>
        <OptionLink
          fallback="people-outline"
          icon="person.2"
          onPress={() => openStep(SETTINGS_STEP_INDEX.mode)}
          title="Mode"
          value={labelOf(MODE_OPTIONS, mode)}
        />
        <OptionLink
          fallback="speedometer-outline"
          icon="gauge.with.dots.needle.50percent"
          onPress={() => openStep(SETTINGS_STEP_INDEX.difficulty)}
          title="Difficulty"
          value={labelOf(DIFFICULTY_OPTIONS, difficulty)}
        />
      </Tray.Section>
    </Tray.Body>
  );
}

export function ModeOptions({ mode, onChange }: GameOptionsProps) {
  return (
    <Tray.Body>
      <Tray.Section style={{ gap: 14 }}>
        <OptionGrid>
          {MODE_OPTIONS.map(option => (
            <OptionTile
              key={option.value}
              label={option.label}
              onPress={() => onChange({ mode: option.value })}
              selected={mode === option.value}
              visual={{ fallback: option.fallback, icon: option.icon }}
            />
          ))}
        </OptionGrid>
      </Tray.Section>
    </Tray.Body>
  );
}

export function DifficultyOptions({ difficulty, onChange }: GameOptionsProps) {
  return (
    <Tray.Body>
      <Tray.Section style={{ gap: 14 }}>
        <OptionGrid>
          {DIFFICULTY_OPTIONS.map(option => (
            <OptionTile
              key={option.value}
              label={option.label}
              onPress={() => onChange({ difficulty: option.value })}
              selected={difficulty === option.value}
              visual={{ fallback: option.fallback, icon: option.icon }}
            />
          ))}
        </OptionGrid>
      </Tray.Section>
    </Tray.Body>
  );
}

// the chess choices below stay only for the old onboarding until it gets Sudoku copy
export function GameModeOptions({ gameMode, onChange }: Pick<GameOptionsProps, 'gameMode' | 'onChange'>) {
  return (
    <Tray.Body>
      <Tray.Section style={{ gap: 14 }}>
        <OptionGrid>
          {GAME_MODE_OPTIONS.map(option => (
            <OptionTile
              key={option.value}
              label={option.label}
              onPress={() => onChange({ gameMode: option.value })}
              selected={gameMode === option.value}
              visual={{ fallback: option.fallback, icon: option.icon }}
            />
          ))}
        </OptionGrid>
      </Tray.Section>
    </Tray.Body>
  );
}

export function HumanColorOptions({ humanColor, onChange }: Pick<GameOptionsProps, 'humanColor' | 'onChange'>) {
  const kings = useKingImages();

  return (
    <Tray.Body>
      <Tray.Section style={{ gap: 14 }}>
        <OptionGrid>
          {HUMAN_COLOR_OPTIONS.map(option => (
            <OptionTile
              key={option.value}
              label={option.label}
              onPress={() => onChange({ humanColor: option.value })}
              selected={humanColor === option.value}
              visual={{ image: kings[option.value] }}
            />
          ))}
        </OptionGrid>
      </Tray.Section>
    </Tray.Body>
  );
}

export function AgentOptions({ agent, onChange }: Pick<GameOptionsProps, 'agent' | 'onChange'> & Partial<GameSettings>) {
  return (
    <Tray.Body>
      <Tray.Section style={{ gap: 14 }}>
        <OptionGrid>
          {AGENT_OPTIONS.map(option => (
            <OptionTile
              key={option.value}
              label={option.label}
              onPress={() => onChange({ agent: option.value })}
              selected={agent === option.value}
              visual={{ fallback: option.fallback, icon: option.icon }}
            />
          ))}
        </OptionGrid>
      </Tray.Section>
    </Tray.Body>
  );
}
