import type { QuestionResponse } from '~/api/generated/model'

export interface QuizQuestionCardProps {
  readonly question: QuestionResponse
  readonly selectedOptionIndex?: number
  readonly isDisabled?: boolean
}

export type QuizQuestionCardEmits = {
  select: [optionIndex: number]
}

export interface QuizQuestionOption {
  readonly optionIndex: number
  readonly letter: string
  readonly text: string
  readonly isSelected: boolean
}
