import { describe, expect, it } from 'vitest'
import type { ExamAnswer, ExamTask } from '~/api/generated/model'
import {
  createEmptyExamAnswer,
  formatOptionNumbers,
  formatPoints,
  formatSlotLetters,
  getExamAnswerState,
  groupExamSections,
  toExamImageUrl,
} from './exam'

describe('getExamAnswerState', () => {
  it.each([
    ['no answer', undefined, 'empty'],
    ['a blank single', { taskNumber: 1, type: 'single', optionIndex: null }, 'empty'],
    ['a single', { taskNumber: 1, type: 'single', optionIndex: 0 }, 'answered'],
    ['a blank matching', { taskNumber: 21, type: 'matching', optionIndexes: [null, null, null, null] }, 'empty'],
    ['a partial matching', { taskNumber: 21, type: 'matching', optionIndexes: [1, null, 1, null] }, 'partial'],
    ['a full ordering', { taskNumber: 25, type: 'ordering', eventIndexes: [2, 0, 3, 1] }, 'answered'],
    ['one mark of three', { taskNumber: 28, type: 'multiple', markedOptionIndexes: [4] }, 'partial'],
    ['three marks', { taskNumber: 28, type: 'multiple', markedOptionIndexes: [0, 2, 4] }, 'answered'],
    ['no marks', { taskNumber: 28, type: 'multiple', markedOptionIndexes: [] }, 'empty'],
  ] satisfies Array<[string, ExamAnswer | undefined, string]>)('%s is %s', (_case, answer, expectedState) => {
    expect(getExamAnswerState(answer)).toBe(expectedState)
  })
})

describe('createEmptyExamAnswer', () => {
  it.each([
    [{ number: 1, type: 'single' }, { taskNumber: 1, type: 'single', optionIndex: null }],
    [{ number: 21, type: 'matching' }, { taskNumber: 21, type: 'matching', optionIndexes: [null, null, null, null] }],
    [{ number: 25, type: 'ordering' }, { taskNumber: 25, type: 'ordering', eventIndexes: [null, null, null, null] }],
    [{ number: 28, type: 'multiple' }, { taskNumber: 28, type: 'multiple', markedOptionIndexes: [] }],
  ])('starts %o with nothing picked', (task, expectedAnswer) => {
    expect(createEmptyExamAnswer(task as ExamTask)).toEqual(expectedAnswer)
  })
})

describe('groupExamSections', () => {
  it('groups runs of same-type tasks', () => {
    const tasks: Array<Pick<ExamTask, 'number' | 'type'>> = [
      { number: 1, type: 'single' },
      { number: 2, type: 'single' },
      { number: 3, type: 'matching' },
      { number: 4, type: 'multiple' },
      { number: 5, type: 'multiple' },
    ]
    expect(groupExamSections(tasks)).toEqual([
      { type: 'single', firstTaskNumber: 1, lastTaskNumber: 2, taskNumbers: [1, 2] },
      { type: 'matching', firstTaskNumber: 3, lastTaskNumber: 3, taskNumbers: [3] },
      { type: 'multiple', firstTaskNumber: 4, lastTaskNumber: 5, taskNumbers: [4, 5] },
    ])
  })
})

describe('formatting', () => {
  it('prefixes image paths with the base URL, with or without a trailing slash', () => {
    expect(toExamImageUrl('/', 'exams/a.webp')).toBe('/exams/a.webp')
    expect(toExamImageUrl('/repo/pr-preview/pr-1', 'exams/a.webp')).toBe('/repo/pr-preview/pr-1/exams/a.webp')
  })

  it('formats answer-sheet pairs and option numbers', () => {
    expect(formatSlotLetters([3, null, 0, 4])).toBe('1–Г, 2–—, 3–А, 4–Д')
    expect(formatOptionNumbers([6, 1, 3])).toBe('2, 4, 7')
    expect(formatOptionNumbers([])).toBe('—')
  })

  it.each([
    [0, '0 балів'],
    [1, '1 бал'],
    [3, '3 бали'],
    [11, '11 балів'],
    [21, '21 бал'],
    [54, '54 бали'],
  ])('formats %i points as %s', (points, expectedLabel) => {
    expect(formatPoints(points)).toBe(expectedLabel)
  })
})
