export interface ExamTaskMultipleProps {
  readonly options: ReadonlyArray<string>
  readonly markedOptionIndexes: ReadonlyArray<number>
  readonly isDisabled: boolean
}

export type ExamTaskMultipleEmits = {
  change: [markedOptionIndexes: Array<number>]
}

export interface MultipleOptionView {
  readonly optionIndex: number
  readonly text: string
  readonly isMarked: boolean
  /** Three are already marked: the rest can't be, like on the answer sheet. */
  readonly isLocked: boolean
}
