import { useUniwind } from 'uniwind';

import { getSheetBoardColors, getSheetColors } from '@/constants/sheet';

// the palette for the current theme
export function useSheetColors() {
  const { theme } = useUniwind();
  const isDark = theme === 'dark';

  return {
    boardColors: getSheetBoardColors(theme),
    colors: getSheetColors(theme),
    isDark,
  };
}
