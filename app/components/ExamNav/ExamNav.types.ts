import type { ExamAnswerState, ExamSection } from '~/utils/exam'

export interface ExamNavProps {
  readonly sections: ReadonlyArray<ExamSection>
  readonly answerStates: Readonly<Record<number, ExamAnswerState>>
  readonly currentTaskNumber: number
  readonly isDisabled: boolean
}

export type ExamNavEmits = {
  select: [taskNumber: number]
}
