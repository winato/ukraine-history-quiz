import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ExamChoice, ExamImage, ExamTaskType } from '#shared/contract/exams'
import type { ExamTask, ExamVariantData } from './exam-data.types'
import { EXAM_VARIANTS, getTaskMaxPoints } from './index'

const PUBLIC_DIR = resolve(import.meta.dirname, '../../../public')

const TASK_COUNT = 30
const MAX_POINTS = 54

// Every НМТ history paper since 2023 has the same layout
const expectedTypeOf = (taskNumber: number): ExamTaskType => {
  if (taskNumber <= 20) return 'single'
  if (taskNumber <= 24) return 'matching'
  if (taskNumber <= 27) return 'ordering'
  return 'multiple'
}

const isDistinct = (values: ReadonlyArray<number>): boolean => new Set(values).size === values.length

const isIndexBelow = (limit: number) => (value: number): boolean =>
  Number.isInteger(value) && value >= 0 && value < limit

const choiceImages = (choices: ReadonlyArray<ExamChoice>): Array<ExamImage> =>
  choices.flatMap((choice) => (choice.image === undefined ? [] : [choice.image]))

const collectImages = (task: ExamTask): Array<ExamImage> => {
  const stemImages = task.stem.flatMap((block) => (block.kind === 'image' ? [block.image] : []))
  if (task.type === 'single') return [...stemImages, ...choiceImages(task.options)]
  if (task.type === 'ordering') return [...stemImages, ...choiceImages(task.events)]
  return stemImages
}

const hasContent = (choice: ExamChoice): boolean => (choice.text?.trim() ?? '') !== '' || choice.image !== undefined

// Returns a description of what's wrong, so a failure names the task instead of a bare `false`
const findTaskProblem = (task: ExamTask): string | null => {
  if (task.stem.length === 0) return 'empty stem'
  if (task.type === 'single') {
    if (task.options.length !== 4 || !task.options.every(hasContent)) return 'needs 4 non-empty options'
    if (!isIndexBelow(4)(task.answer)) return 'answer out of range'
    return null
  }
  if (task.type === 'matching') {
    if (task.items.length !== 4 || task.options.length !== 5) return 'needs 4 items and 5 options'
    if (task.answer.length !== 4 || !task.answer.every(isIndexBelow(5)) || !isDistinct(task.answer)) {
      return 'answer must be 4 distinct options'
    }
    return null
  }
  if (task.type === 'ordering') {
    if (task.events.length !== 4 || !task.events.every(hasContent)) return 'needs 4 non-empty events'
    if (task.answer.length !== 4 || !task.answer.every(isIndexBelow(4)) || !isDistinct(task.answer)) {
      return 'answer must be a permutation of the 4 events'
    }
    return null
  }
  if (task.options.length !== 7) return 'needs 7 options'
  if (task.answer.length !== 3 || !task.answer.every(isIndexBelow(7)) || !isDistinct(task.answer)) {
    return 'answer must be 3 distinct options'
  }
  return task.answer.every((value, index) => index === 0 || value > (task.answer[index - 1] ?? -1))
    ? null
    : 'answer must be ascending'
}

describe.each(EXAM_VARIANTS.map((variant): [string, ExamVariantData] => [variant.slug, variant]))(
  'exam variant %s',
  (slug, variant) => {
    it('has 30 tasks numbered 1–30 in the НМТ layout', () => {
      expect(variant.tasks).toHaveLength(TASK_COUNT)
      expect(variant.tasks.map((task) => task.number)).toEqual(Array.from({ length: TASK_COUNT }, (_, index) => index + 1))
      expect(variant.tasks.map((task) => task.type)).toEqual(variant.tasks.map((task) => expectedTypeOf(task.number)))
    })

    it('has well-formed options and answer keys', () => {
      const problems = variant.tasks.flatMap((task) => {
        const problem = findTaskProblem(task)
        return problem === null ? [] : [`task ${task.number}: ${problem}`]
      })
      expect(problems).toEqual([])
    })

    it('adds up to 54 points', () => {
      expect(variant.tasks.reduce((total, task) => total + getTaskMaxPoints(task), 0)).toBe(MAX_POINTS)
    })

    it('references only images of its own folder that exist, with alt text', () => {
      const images = variant.tasks.flatMap(collectImages)
      expect(images.length).toBeGreaterThan(0)
      const missing = images.filter((image) => !existsSync(resolve(PUBLIC_DIR, image.src)))
      expect(missing).toEqual([])
      expect(images.every((image) => image.src.startsWith(`exams/${slug}/`) && image.alt.trim() !== '')).toBe(true)
    })
  },
)

describe('exam variants', () => {
  it('have unique slugs, newest first', () => {
    const slugs = EXAM_VARIANTS.map((variant) => variant.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    const years = EXAM_VARIANTS.map((variant) => variant.year)
    expect(years).toEqual(years.toSorted((first, second) => second - first))
  })
})
