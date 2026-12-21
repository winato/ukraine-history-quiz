import { computed } from 'vue'
import type { ComputedRef } from 'vue'

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const

export type ThemePreference = (typeof THEME_PREFERENCES)[number]

const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system'

interface UseThemeReturn {
  readonly themePreference: ComputedRef<ThemePreference>
  readonly setThemePreference: (preference: ThemePreference) => void
}

/** The theme the user picked, remembered on the device in a cookie. */
export const useTheme = (): UseThemeReturn => {
  const colorMode = useColorMode()

  // The value comes from a cookie, so it can be anything
  const themePreference = computed(
    (): ThemePreference =>
      THEME_PREFERENCES.find((preference) => preference === colorMode.preference) ?? DEFAULT_THEME_PREFERENCE,
  )

  const setThemePreference = (preference: ThemePreference): void => {
    colorMode.preference = preference
  }

  return { themePreference, setThemePreference }
}
