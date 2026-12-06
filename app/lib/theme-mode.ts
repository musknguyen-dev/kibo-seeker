import { useLayoutEffect } from 'react'
import { useColorScheme } from 'react-native'
import { create } from 'zustand'
import i18n from '@/i18n'
import { applyTheme, themeIsDark } from '@/constants/theme'
import { usePrefs } from '@/lib/prefs'

// Light / dark theme. `C`, `TONES.glass` and the light BACKDROPS are swapped in place by applyTheme();
// this store + the i18n 'themeChanged' event make mounted components re-render with the new values
// (every component using useTranslation() re-renders on that event, see i18n/index.ts).
export const useThemeStore = create<{ dark: boolean; rev: number }>(() => ({ dark: false, rev: 0 }))

/** Subscribe a component to theme changes. Returns true when dark. */
export const useDark = () => useThemeStore((s) => s.dark)

/** Root only: resolve the preference + system scheme and apply it. */
export function useThemeSync() {
  const pref = usePrefs((s) => s.theme)
  const system = useColorScheme()
  const dark = pref === 'dark' || (pref === 'system' && system === 'dark')
  // Mutate during render so this render pass already paints with the right palette (no light flash)...
  if (dark !== themeIsDark) applyTheme(dark)
  // ...then wake up everything already mounted.
  useLayoutEffect(() => {
    if (useThemeStore.getState().dark === dark) return
    useThemeStore.setState((s) => ({ dark, rev: s.rev + 1 }))
    i18n.emit('themeChanged')
  }, [dark])
  return dark
}
