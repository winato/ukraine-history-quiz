/** Color band of a score: `high` from 80%, `mid` from 50%, otherwise `low`. */
export type ScoreLevel = 'high' | 'mid' | 'low'

const HIGH_SCORE_MIN_PERCENTAGE = 80
const MID_SCORE_MIN_PERCENTAGE = 50

/** `85` → `high`, `50` → `mid`, `49` → `low`. */
export const toScoreLevel = (percentage: number): ScoreLevel => {
  if (percentage >= HIGH_SCORE_MIN_PERCENTAGE) return 'high'
  if (percentage >= MID_SCORE_MIN_PERCENTAGE) return 'mid'
  return 'low'
}
