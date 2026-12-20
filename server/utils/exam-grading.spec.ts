import { describe, expect, it } from 'vitest'
import type { ExamAnswer } from '#shared/contract/exams'
import type {
  ExamVariantData,
  MatchingTask,
  MultipleChoiceTask,
  OrderingTask,
  SingleChoiceTask,
} from '~~/server/data/exams/exam-data.types'
import { NMT_2026_DEMO } from '~~/server/data/exams/nmt-2026-demo'
import { buildKeyAnswer } from '~~/tests/unit/server/exam-fixtures'
import { gradeExam, scoreExamTask } from './exam-grading'

type Slots = Array<number | null>

const SINGLE_TASK: SingleChoiceTask = {
  number: 1,
  type: 'single',
  stem: [],
  options: [{ text: 'А' }, { text: 'Б' }, { text: 'В' }, { text: 'Г' }],
  answer: 2,
}

const MATCHING_TASK: MatchingTask = {
  number: 21,
  type: 'matching',
  stem: [],
  items: ['1', '2', '3', '4'],
  options: ['А', 'Б', 'В', 'Г', 'Д'],
  answer: [3, 0, 4, 1],
}

const ORDERING_TASK: OrderingTask = {
  number: 25,
  type: 'ordering',
  stem: [],
  events: [{ text: 'А' }, { text: 'Б' }, { text: 'В' }, { text: 'Г' }],
  answer: [2, 0, 3, 1],
}

const MULTIPLE_TASK: MultipleChoiceTask = {
  number: 28,
  type: 'multiple',
  stem: [],
  options: ['1', '2', '3', '4', '5', '6', '7'],
  answer: [1, 3, 6],
}

const single = (optionIndex: number | null): ExamAnswer => ({ taskNumber: 1, type: 'single', optionIndex })
const matching = (optionIndexes: Slots): ExamAnswer => ({ taskNumber: 21, type: 'matching', optionIndexes })
const ordering = (eventIndexes: Slots): ExamAnswer => ({ taskNumber: 25, type: 'ordering', eventIndexes })
const multiple = (markedOptionIndexes: Array<number>): ExamAnswer => ({
  taskNumber: 28,
  type: 'multiple',
  markedOptionIndexes,
})

describe('scoreExamTask', () => {
  it.each([
    ['the right option', single(2), 1],
    ['a wrong option', single(1), 0],
    ['a blank answer', single(null), 0],
    ['no answer', undefined, 0],
  ])('single: %s scores %i', (_case, answer, expectedPoints) => {
    expect(scoreExamTask(SINGLE_TASK, answer)).toBe(expectedPoints)
  })

  it.each([
    ['all four pairs', [3, 0, 4, 1], 4],
    ['three pairs', [3, 0, 4, 2], 3],
    ['two pairs and two blanks', [3, null, 4, null], 2],
    ['a repeated letter, right once', [3, 3, 3, 3], 1],
    ['no pairs', [0, 1, 2, 3], 0],
    ['all blank', [null, null, null, null], 0],
  ] satisfies Array<[string, Slots, number]>)('matching: %s scores %i', (_case, optionIndexes, expectedPoints) => {
    expect(scoreExamTask(MATCHING_TASK, matching(optionIndexes))).toBe(expectedPoints)
  })

  it.each([
    ['the whole order', [2, 0, 3, 1], 3],
    ['first and last, middle swapped', [2, 3, 0, 1], 2],
    ['only the first', [2, 1, 0, 3], 1],
    ['only the last', [0, 2, 3, 1], 1],
    ['only the middle two', [1, 0, 3, 2], 0],
    ['everything wrong', [1, 2, 0, 3], 0],
    ['first and last with blank middle', [2, null, null, 1], 2],
    ['only the first, rest blank', [2, null, null, null], 1],
    ['all blank', [null, null, null, null], 0],
  ] satisfies Array<[string, Slots, number]>)('ordering: %s scores %i', (_case, eventIndexes, expectedPoints) => {
    expect(scoreExamTask(ORDERING_TASK, ordering(eventIndexes))).toBe(expectedPoints)
  })

  it.each([
    ['all three right', [1, 3, 6], 3],
    ['two right, one wrong', [1, 3, 5], 2],
    ['one right', [0, 3], 1],
    ['none right', [0, 2, 4], 0],
    ['nothing marked', [], 0],
  ] satisfies Array<[string, Array<number>, number]>)('multiple: %s scores %i', (_case, markedIndexes, expectedPoints) => {
    expect(scoreExamTask(MULTIPLE_TASK, multiple(markedIndexes))).toBe(expectedPoints)
  })

  it('scores 0 for an answer of another type', () => {
    expect(scoreExamTask(MATCHING_TASK, ordering([3, 0, 4, 1]))).toBe(0)
  })
})

describe('gradeExam', () => {
  const VARIANT: ExamVariantData = {
    slug: 'test-variant',
    title: 'Тестовий варіант',
    year: 2026,
    source: 'test',
    tasks: [SINGLE_TASK, MATCHING_TASK, ORDERING_TASK, MULTIPLE_TASK],
  }

  it('records points for every task, keeping blank tasks without an answer field', () => {
    const gradedExam = gradeExam(VARIANT, [single(2), ordering([2, 3, 0, 1]), multiple([1, 5])])

    expect(gradedExam).toEqual({
      gradedAnswers: [
        { taskNumber: 1, type: 'single', optionIndex: 2, points: 1 },
        { taskNumber: 21, type: 'matching', points: 0 },
        { taskNumber: 25, type: 'ordering', eventIndexes: [2, 3, 0, 1], points: 2 },
        { taskNumber: 28, type: 'multiple', markedOptionIndexes: [1, 5], points: 1 },
      ],
      score: 4,
      maxScore: 11,
    })
  })

  it('treats an answer of another type as blank', () => {
    const { gradedAnswers } = gradeExam(VARIANT, [{ taskNumber: 21, type: 'single', optionIndex: 0 }])
    expect(gradedAnswers[1]).toEqual({ taskNumber: 21, type: 'matching', points: 0 })
  })

  it('gives 54 points for the key of a real variant', () => {
    const keyAnswers = NMT_2026_DEMO.tasks.map(buildKeyAnswer)

    expect(gradeExam(NMT_2026_DEMO, keyAnswers)).toMatchObject({ score: 54, maxScore: 54 })
    expect(gradeExam(NMT_2026_DEMO, [])).toMatchObject({ score: 0, maxScore: 54 })
  })
})
