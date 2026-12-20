import type { AttemptMode } from '~/api/generated/model'

export interface ActiveAttemptChoiceProps {
  /** Mode of the attempt already in progress, which differs from the one the user picked. */
  readonly activeMode: AttemptMode
  readonly isPending: boolean
}

export type ActiveAttemptChoiceEmits = {
  continueActive: []
  finishActive: []
}
