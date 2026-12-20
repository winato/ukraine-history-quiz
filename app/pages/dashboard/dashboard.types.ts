import type { ModeCardProps } from '~/components/ModeCard/ModeCard.types'

export type PracticeMode = 'exam' | 'quiz' | 'mistakes'

export interface ModeCardEntry extends ModeCardProps {
  readonly mode: PracticeMode
}

export interface ModeCardsInput {
  readonly isGuest: boolean
  /** `undefined` while the count is loading, after it failed to load, and for a guest. */
  readonly mistakeCount?: number
  readonly hasMistakesLoadFailed: boolean
}
