/** What the previous/next/submit controls of a quiz and an exam attempt have in common. */
export interface AttemptNavProps {
  readonly canGoBack: boolean
  readonly canGoNext: boolean
  readonly isSubmitting: boolean
  readonly hasSubmitFailed: boolean
  readonly isDisabled: boolean
}
