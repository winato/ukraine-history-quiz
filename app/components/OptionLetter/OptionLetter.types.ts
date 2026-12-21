export type OptionLetterState = 'neutral' | 'selected' | 'correct' | 'wrong'

export interface OptionLetterProps {
  readonly letter: string
  /** `md` by default; `sm` fits the denser result lists. */
  readonly size?: 'sm' | 'md'
  /** `neutral` by default. */
  readonly state?: OptionLetterState
}
