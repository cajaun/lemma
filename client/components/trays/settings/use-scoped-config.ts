import { useCallback } from 'react';

import { gameActions, useSettingsSlice } from '@/stores/games';
import type { GameConfig } from '@/types/games';

import type { SettingsScope } from './types';

// defaults shape new games while a started game moves to a new one for a new mode or difficulty
export function useScopedConfig(scope: SettingsScope) {
  const { defaults, game } = useSettingsSlice(scope);
  const editsGame = scope === 'game' && game !== null;
  const config: GameConfig = editsGame ? game.config : defaults;

  const change = useCallback(
    (changes: Partial<GameConfig>) => {
      if (!editsGame || !game) {
        gameActions.setDefaults(changes);
        return;
      }
      const newPuzzle =
        (changes.mode !== undefined && changes.mode !== (game.config.mode ?? 'classic')) ||
        (changes.difficulty !== undefined && changes.difficulty !== (game.config.difficulty ?? 'easy'));
      if (newPuzzle && game.started) {
        gameActions.createGame({ ...game.config, ...changes });
        return;
      }
      if (newPuzzle) {
        gameActions.reconfigureGame(game.id, changes);
        return;
      }
      gameActions.updateGameConfig(game.id, changes);
    },
    [editsGame, game],
  );

  return {
    change,
    config,
    modeLocked: editsGame && (game?.started ?? false),
    scope: editsGame ? ('game' as const) : ('defaults' as const),
  };
}
