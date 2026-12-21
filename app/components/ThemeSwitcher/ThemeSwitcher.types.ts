import type { ThemePreference } from '~/composables/useTheme'

export interface ThemeOption {
  readonly preference: ThemePreference
  /** Name in the menu. */
  readonly label: string
  /** The same word inside the button's name: "Тема: світла". */
  readonly currentLabel: string
  /** Path data of the 24×24 outline icon. */
  readonly iconPath: string
}
