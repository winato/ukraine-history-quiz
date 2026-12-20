export interface ExamTaskControlsProps {
  readonly canGoBack: boolean
  readonly canGoNext: boolean
  readonly isSubmitting: boolean
  readonly hasSubmitFailed: boolean
  readonly isDisabled: boolean
}

export type ExamTaskControlsEmits = {
  previous: []
  next: []
  finish: []
  retry: []
}
