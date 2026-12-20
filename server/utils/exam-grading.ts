import type { ExamAnswer } from '#shared/contract/exams'
import type {
  ExamTask,
  ExamVariantData,
  MatchingTask,
  MultipleChoiceTask,
  OrderingTask,
  SingleChoiceTask,
} from '~~/server/data/exams/exam-data.types'
import { getTaskMaxPoints } from '~~/server/data/exams'
import type { ExamAnswerRecord } from '~~/server/models/ExamAttempt'

type AnswerOfType<Type extends ExamAnswer['type']> = Extract<ExamAnswer, { type: Type }>

export interface GradedExam {
  /** One record per task of the variant, in task order; a blank task keeps only its number and type. */
  readonly gradedAnswers: Array<ExamAnswerRecord>
  readonly score: number
  readonly maxScore: number
}

const ORDERING_FULL_POINTS = 3
const ORDERING_FIRST_AND_LAST_POINTS = 2
const ORDERING_FIRST_OR_LAST_POINTS = 1

const countMatchingSlots = (selectedIndexes: ReadonlyArray<number | null>, keyIndexes: ReadonlyArray<number>): number =>
  keyIndexes.filter((keyIndex, slotIndex) => selectedIndexes[slotIndex] === keyIndex).length

const scoreSingle = (task: SingleChoiceTask, answer: AnswerOfType<'single'>): number =>
  answer.optionIndex === task.answer ? 1 : 0

// Each item is its own pair: repeating a letter is allowed, every slot is graded independently
const scoreMatching = (task: MatchingTask, answer: AnswerOfType<'matching'>): number =>
  countMatchingSlots(answer.optionIndexes, task.answer)

// НМТ rule: 3 for the whole order, 2 for the first and the last event in place, 1 for only one of them
const scoreOrdering = (task: OrderingTask, answer: AnswerOfType<'ordering'>): number => {
  const lastPosition = task.answer.length - 1
  const isWholeOrderRight = countMatchingSlots(answer.eventIndexes, task.answer) === task.answer.length
  const isFirstRight = answer.eventIndexes[0] === task.answer[0]
  const isLastRight = answer.eventIndexes[lastPosition] === task.answer[lastPosition]

  if (isWholeOrderRight) return ORDERING_FULL_POINTS
  if (isFirstRight && isLastRight) return ORDERING_FIRST_AND_LAST_POINTS
  return isFirstRight || isLastRight ? ORDERING_FIRST_OR_LAST_POINTS : 0
}

// No penalty for a wrong mark: the contract already caps marks at three, unique
const scoreMultiple = (task: MultipleChoiceTask, answer: AnswerOfType<'multiple'>): number =>
  answer.markedOptionIndexes.filter((markedIndex) => task.answer.includes(markedIndex)).length

/** Points for one task; a missing answer, or one of another type, scores 0. */
export const scoreExamTask = (task: ExamTask, answer: ExamAnswer | undefined): number => {
  if (answer === undefined) return 0
  if (task.type === 'single' && answer.type === 'single') return scoreSingle(task, answer)
  if (task.type === 'matching' && answer.type === 'matching') return scoreMatching(task, answer)
  if (task.type === 'ordering' && answer.type === 'ordering') return scoreOrdering(task, answer)
  if (task.type === 'multiple' && answer.type === 'multiple') return scoreMultiple(task, answer)
  return 0
}

/** Grades every task of the variant against `answers` (any subset, one per task). */
export const gradeExam = (variant: ExamVariantData, answers: ReadonlyArray<ExamAnswer>): GradedExam => {
  const answersByTaskNumber = new Map(answers.map((answer) => [answer.taskNumber, answer]))

  const gradedAnswers = variant.tasks.map((task): ExamAnswerRecord => {
    const answer = answersByTaskNumber.get(task.number)
    const points = scoreExamTask(task, answer)
    const isAnswerOfTask = answer !== undefined && answer.type === task.type
    return isAnswerOfTask ? { ...answer, points } : { taskNumber: task.number, type: task.type, points }
  })

  return {
    gradedAnswers,
    score: gradedAnswers.reduce((total, gradedAnswer) => total + (gradedAnswer.points ?? 0), 0),
    maxScore: variant.tasks.reduce((total, task) => total + getTaskMaxPoints(task), 0),
  }
}
