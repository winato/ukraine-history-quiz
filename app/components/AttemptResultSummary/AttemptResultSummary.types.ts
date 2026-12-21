import type { AttemptFinishInfoProps } from '~/components/AttemptFinishInfo/AttemptFinishInfo.types'
import type { ScoreLevel } from '~/utils/score'

export interface AttemptResultSummaryProps extends Pick<AttemptFinishInfoProps, 'finishReason' | 'completedAt'> {
  /** Small heading above the score. */
  readonly label: string
  /** `85%` or `41 / 54`. */
  readonly scoreText: string
  readonly scoreLevel: ScoreLevel
}
