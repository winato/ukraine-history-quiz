export interface ShareResultProps {
  readonly attemptId: string
  /** `null` while the result isn't shared. */
  readonly shareToken: string | null
}

export interface ShareFeedback {
  readonly tone: 'success' | 'error'
  readonly text: string
}
