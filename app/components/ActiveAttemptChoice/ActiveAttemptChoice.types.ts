import type { AttemptMode } from '~/api/generated/model'

export interface ActiveAttemptChoiceProps {
  /** Mode of the attempt already in progress, which differs from the one the user picked. */
  readonly activeMode: AttemptMode
  /** Overrides the title derived from `activeMode`, e.g. for an unfinished exam. */
  readonly title?: string
  readonly isPending: boolean
}

export type ActiveAttemptChoiceEmits = {
  continueActive: []
  finishActive: []
}
