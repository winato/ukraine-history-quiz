import type { AttemptNavProps } from '~/types/attempt-nav'

export interface QuizNavProps extends AttemptNavProps {
  readonly isLastQuestion: boolean
  readonly canSubmit: boolean
  readonly unansweredQuestionCount: number
}

export type QuizNavEmits = {
  previous: []
  next: []
  submit: []
  retry: []
  showUnanswered: []
}
