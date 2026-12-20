export interface ExamTaskMultipleProps {
  readonly options: ReadonlyArray<string>
  readonly markedOptionIndexes: ReadonlyArray<number>
  readonly isDisabled: boolean
}

export type ExamTaskMultipleEmits = {
  change: [markedOptionIndexes: Array<number>]
}
