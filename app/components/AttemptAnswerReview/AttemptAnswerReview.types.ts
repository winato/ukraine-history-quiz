import type { AnswerDetail } from '~/api/generated/model'

export interface AttemptAnswerReviewProps {
  readonly answers: ReadonlyArray<AnswerDetail>
}
