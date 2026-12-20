import type { ExamChoice } from '~/api/generated/model'

export interface ExamTaskSingleProps {
  readonly taskNumber: number
  readonly options: ReadonlyArray<ExamChoice>
  readonly selectedOptionIndex: number | null
  readonly isDisabled: boolean
}

export type ExamTaskSingleEmits = {
  select: [optionIndex: number]
}
