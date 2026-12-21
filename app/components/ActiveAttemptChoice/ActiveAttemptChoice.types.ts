export interface ActiveAttemptChoiceProps {
  /** Names the attempt already in progress, which differs from the one the user picked. */
  readonly title: string
  readonly isPending: boolean
}

export type ActiveAttemptChoiceEmits = {
  continueActive: []
  finishActive: []
}
