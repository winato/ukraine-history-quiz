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

export interface TaskButtonView {
  readonly taskNumber: number
  readonly state: ExamAnswerState
  readonly isCurrent: boolean
  readonly ariaLabel: string
}

export interface SectionView {
  readonly firstTaskNumber: number
  readonly title: string
  readonly taskButtons: ReadonlyArray<TaskButtonView>
}
