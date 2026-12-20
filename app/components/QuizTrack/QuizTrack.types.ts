export interface QuizTrackProps {
  readonly questionIds: ReadonlyArray<string>
  readonly answeredQuestionIds: ReadonlySet<string>
  readonly currentIndex: number
  readonly isDisabled?: boolean
}

export type QuizTrackEmits = {
  select: [questionIndex: number]
}

export interface QuizTrackSegment {
  readonly questionId: string
  readonly questionIndex: number
  readonly isAnswered: boolean
  readonly isActive: boolean
  readonly ariaLabel: string
}
