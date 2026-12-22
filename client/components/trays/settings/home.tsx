import { View } from 'react-native';

import { Tray, useTrayNavigation } from 'react-native-morpheus';

import { OptionGrid, OptionLink, OptionTile } from '@/components/trays/shared/option-ui';
import { gameActions } from '@/stores/games';

import { CATEGORY_OPTIONS, CATEGORY_STEP_INDEX } from './constants';
import type { SettingsScope } from './types';

// waits for Settings to slide away before the sheet changes underneath
const PREVIEW_DELAY_MS = 400;

// the chess depth page stays hidden
const SHOWN_CATEGORIES = CATEGORY_OPTIONS.filter(option => option.key !== 'gameplay');

export function SettingsHomeBody({ scope }: { scope: SettingsScope }) {
  const { close, next } = useTrayNavigation();
  const { resetLibrary, seedSampleHistory, simulateWin } = gameActions;
  const openCategory = (category: keyof typeof CATEGORY_STEP_INDEX) => {
    for (let step = 0; step < CATEGORY_STEP_INDEX[category]; step += 1) next();
  };

  return (
    <Tray.Body>
      <Tray.Section style={{ gap: 14 }}>
        <OptionGrid>
          {SHOWN_CATEGORIES.map(option => (
            <OptionTile
              key={option.key}
              label={option.title}
              onPress={() => openCategory(option.key)}
              visual={{ fallback: option.fallback, icon: option.icon }}
            />
          ))}
        </OptionGrid>
        {__DEV__ && scope === 'game' ? (
          <OptionLink
            fallback="trophy-outline"
            icon="trophy"
            onPress={() => {
              close();
              setTimeout(simulateWin, PREVIEW_DELAY_MS);
            }}
            title="Simulate a solve"
            value="Dev · fill this grid as solved"
          />
        ) : null}
        {__DEV__ && scope === 'defaults' ? (
          <View style={{ gap: 10 }}>
            <OptionLink
              fallback="time-outline"
              icon="clock.arrow.circlepath"
              onPress={() => {
                seedSampleHistory();
                close();
              }}
              title="Add sample history"
              value="Dev · games on the past six days"
            />
            <OptionLink
              fallback="refresh-outline"
              icon="arrow.counterclockwise"
              onPress={() => {
                close();
                void resetLibrary();
              }}
              title="Reset app"
              value="Dev · delete all games"
            />
          </View>
        ) : null}
      </Tray.Section>
    </Tray.Body>
  );
}
