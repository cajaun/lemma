import { memo } from 'react';
import { SfSymbol } from '@/components/shared/sf-symbol';
import { useSheetColors } from '@/hooks/use-sheet-colors';
import { TRAY_STEP_OPTIONS } from '@/components/trays/shared/tray-style';
import { Tray } from 'react-native-morpheus';

import { CategoryOptions } from './category-options';
import { DifficultyOptions, ModeOptions } from './categories/game';
import { CATEGORY_TITLES, SETTINGS_STEP_INDEX } from './constants';
import { SettingsHeader } from './components/settings-header';
import { SettingsInfoBody } from './components/settings-info';
import { SETTINGS_INFO } from './info-content';
import { SettingsHomeBody } from './home';
import { useSettingsState } from './state';
import type { SettingsScope } from './types';
import { useScopedConfig } from './use-scoped-config';

// steps sit flat in order with each category followed by its info page
export const SettingsTray = memo(function SettingsTray({
  scope = 'defaults',
  size = 56,
}: {
  scope?: SettingsScope;
  size?: number;
}) {
  const { settings, update } = useSettingsState();
  const scoped = useScopedConfig(scope);
  const { config } = scoped;
  const { colors } = useSheetColors();
  const triggerStyle = {
    alignItems: 'center' as const,
    backgroundColor: colors.controlBackground,
    borderRadius: size / 2,
    height: size,
    justifyContent: 'center' as const,
    width: size,
  };
  const categoryOptions = {
    appearance: {
      ...settings.appearance,
      onChange: (changes: Partial<typeof settings.appearance>) => update('appearance', changes),
    },
    haptics: {
      ...settings.haptics,
      onChange: (changes: Partial<typeof settings.haptics>) => update('haptics', changes),
    },
    game: {
      agent: config.agent,
      difficulty: config.difficulty ?? 'easy',
      gameMode: config.gameMode,
      mode: config.mode ?? 'classic',
      humanColor: config.humanColor,
      modeLocked: scoped.modeLocked,
      onChange: scoped.change,
    },
    gameplay: {
      depths: config.depths,
      onChange: scoped.change,
    },
  };

  return (
    <Tray.Root stepOptions={TRAY_STEP_OPTIONS}>
      <Tray.Trigger
        accessibilityLabel="Settings"
        haptics={settings.haptics.on ? 'selection' : false}
        style={triggerStyle}
      >
        <SfSymbol
          fallback="settings-sharp"
          name="gearshape.fill"
          size={size * 0.48}
          tintColor={colors.icon}
        />
      </Tray.Trigger>

      <Tray.Step key="settings">
        <SettingsHeader title="Settings" />
        <SettingsHomeBody scope={scoped.scope} />
      </Tray.Step>

      <Tray.Step key="game">
        <SettingsHeader
          backSteps={SETTINGS_STEP_INDEX.game - SETTINGS_STEP_INDEX.settings}
          info="game"
          title={CATEGORY_TITLES.game}
        />
        <CategoryOptions {...categoryOptions} category="game" />
      </Tray.Step>
      <Tray.Step key="game-info">
        <SettingsHeader backSteps={1} title={SETTINGS_INFO['game'].title} />
        <SettingsInfoBody info="game" />
      </Tray.Step>

      <Tray.Step key="mode">
        <SettingsHeader
          backSteps={SETTINGS_STEP_INDEX.mode - SETTINGS_STEP_INDEX.game}
          info="game-mode"
          title="Mode"
        />
        <ModeOptions {...categoryOptions.game} />
      </Tray.Step>
      <Tray.Step key="mode-info">
        <SettingsHeader backSteps={1} title={SETTINGS_INFO['game-mode'].title} />
        <SettingsInfoBody info="game-mode" />
      </Tray.Step>

      <Tray.Step key="difficulty">
        <SettingsHeader
          backSteps={SETTINGS_STEP_INDEX.difficulty - SETTINGS_STEP_INDEX.game}
          info="difficulty"
          title="Difficulty"
        />
        <DifficultyOptions {...categoryOptions.game} />
      </Tray.Step>
      <Tray.Step key="difficulty-info">
        <SettingsHeader backSteps={1} title={SETTINGS_INFO['difficulty'].title} />
        <SettingsInfoBody info="difficulty" />
      </Tray.Step>

      <Tray.Step key="appearance">
        <SettingsHeader
          backSteps={SETTINGS_STEP_INDEX.appearance - SETTINGS_STEP_INDEX.settings}
          info="appearance"
          title={CATEGORY_TITLES.appearance}
        />
        <CategoryOptions {...categoryOptions} category="appearance" />
      </Tray.Step>
      <Tray.Step key="appearance-info">
        <SettingsHeader backSteps={1} title={SETTINGS_INFO['appearance'].title} />
        <SettingsInfoBody info="appearance" />
      </Tray.Step>

      <Tray.Step key="haptics">
        <SettingsHeader
          backSteps={SETTINGS_STEP_INDEX.haptics - SETTINGS_STEP_INDEX.settings}
          info="haptics"
          title={CATEGORY_TITLES.haptics}
        />
        <CategoryOptions {...categoryOptions} category="haptics" />
      </Tray.Step>
      <Tray.Step key="haptics-info">
        <SettingsHeader backSteps={1} title={SETTINGS_INFO['haptics'].title} />
        <SettingsInfoBody info="haptics" />
      </Tray.Step>
    </Tray.Root>
  );
});

export default SettingsTray;
