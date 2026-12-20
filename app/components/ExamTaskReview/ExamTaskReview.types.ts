import type { ExamChoice, ExamTaskReview } from '~/api/generated/model'

export interface ExamTaskReviewProps {
  readonly review: ExamTaskReview
}

/** `full`: all points; `partial`: some; `none`: zero. */
export type ExamReviewScoreLevel = 'full' | 'partial' | 'none'

/** One option of a single or multiple-choice task with what the user picked and what the key says. */
export interface ReviewOptionView {
  readonly marker: string
  readonly choice: ExamChoice
  readonly isPicked: boolean
  readonly isCorrect: boolean
}

/** Answer and key of a matching or ordering task, as answer-sheet pairs. */
export interface ReviewSlotsView {
  readonly listLabel: string
  readonly entries: ReadonlyArray<{ readonly marker: string; readonly choice: ExamChoice }>
  readonly picked: string
  readonly correct: string
}
