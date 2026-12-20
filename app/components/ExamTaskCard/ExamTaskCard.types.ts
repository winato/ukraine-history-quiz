import type {
  ExamAnswer,
  ExamTask,
  MatchingExamAnswer,
  MatchingExamTask,
  MultipleExamAnswer,
  MultipleExamTask,
  OrderingExamAnswer,
  OrderingExamTask,
  SingleExamAnswer,
  SingleExamTask,
} from '~/api/generated/model'

export interface ExamTaskCardProps {
  readonly task: ExamTask
  /** Always the task's own type; an empty answer for an untouched task. */
  readonly answer: ExamAnswer
  readonly isDisabled: boolean
}

export type ExamTaskCardEmits = {
  answer: [answer: ExamAnswer]
}

/** The task and its answer narrowed to one type together, so the template needs no casts. */
export type ExamTaskView =
  | { readonly type: 'single'; readonly task: SingleExamTask; readonly answer: SingleExamAnswer }
  | { readonly type: 'matching'; readonly task: MatchingExamTask; readonly answer: MatchingExamAnswer }
  | { readonly type: 'ordering'; readonly task: OrderingExamTask; readonly answer: OrderingExamAnswer }
  | { readonly type: 'multiple'; readonly task: MultipleExamTask; readonly answer: MultipleExamAnswer }
