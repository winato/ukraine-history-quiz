export interface QuizNavProps {
  readonly canGoBack: boolean
  readonly canGoNext: boolean
  readonly isLastQuestion: boolean
  readonly canSubmit: boolean
  readonly unansweredQuestionCount: number
  readonly isSubmitting: boolean
  readonly hasSubmitFailed: boolean
  readonly isDisabled: boolean
}

export type QuizNavEmits = {
  previous: []
  next: []
  submit: []
  retry: []
  showUnanswered: []
}
