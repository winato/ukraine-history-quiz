import type { ExamChoice, ExamImage } from '~/api/generated/model'

export interface ExamTaskSingleProps {
  readonly taskNumber: number
  readonly options: ReadonlyArray<ExamChoice>
  readonly selectedOptionIndex: number | null
  readonly isDisabled: boolean
}

export type ExamTaskSingleEmits = {
  select: [optionIndex: number]
}

export interface SingleOptionView {
  readonly optionIndex: number
  readonly letter: string
  readonly text?: string
  readonly image?: ExamImage
  readonly isSelected: boolean
}
