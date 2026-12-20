import {
  getStartExamAttemptResponseExamTextBlockMock,
  getStartExamAttemptResponseMatchingExamTaskMock,
  getStartExamAttemptResponseMock,
  getStartExamAttemptResponseMultipleExamTaskMock,
  getStartExamAttemptResponseOrderingExamTaskMock,
  getStartExamAttemptResponseSingleExamTaskMock,
} from '~/api/generated/endpoints/exams/exams.msw'
import type { ExamAttemptSession, ExamChoice, ExamStemBlock, ExamTask } from '~/api/generated/model'

const MOCK_EXAM_DURATION_MILLISECONDS = 3_600_000
const MOCK_EXAM_TASK_COUNT = 30
const LAST_SINGLE_TASK = 20
const LAST_MATCHING_TASK = 24
const LAST_ORDERING_TASK = 27

// A real file from public/exams, so the preview shows how an image stem renders
const MOCK_STEM_IMAGE_BLOCK: ExamStemBlock = {
  kind: 'image',
  image: { src: 'exams/nmt-2026-demo/task-01.webp', alt: 'Картосхема до завдання 1' },
}

const numberedTexts = (label: string, count: number): Array<string> =>
  Array.from({ length: count }, (_unused, textIndex) => `${label} ${textIndex + 1}`)

const textChoices = (label: string, count: number): Array<ExamChoice> =>
  numberedTexts(label, count).map((choiceText) => ({ text: choiceText }))

const buildMockStem = (taskNumber: number): Array<ExamStemBlock> => {
  const questionBlock = getStartExamAttemptResponseExamTextBlockMock()
  return taskNumber === 1 ? [questionBlock, MOCK_STEM_IMAGE_BLOCK] : [questionBlock]
}

// Generated tasks have four of everything and random image URLs: the real НМТ layout instead
const buildMockExamTask = (taskNumber: number): ExamTask => {
  const taskBase = { number: taskNumber, stem: buildMockStem(taskNumber) }
  if (taskNumber <= LAST_SINGLE_TASK) {
    return getStartExamAttemptResponseSingleExamTaskMock({ ...taskBase, maxPoints: 1, options: textChoices('Варіант', 4) })
  }
  if (taskNumber <= LAST_MATCHING_TASK) {
    return getStartExamAttemptResponseMatchingExamTaskMock({
      ...taskBase,
      maxPoints: 4,
      items: numberedTexts('Пункт', 4),
      options: numberedTexts('Варіант', 5),
    })
  }
  if (taskNumber <= LAST_ORDERING_TASK) {
    return getStartExamAttemptResponseOrderingExamTaskMock({ ...taskBase, maxPoints: 3, events: textChoices('Подія', 4) })
  }
  return getStartExamAttemptResponseMultipleExamTaskMock({ ...taskBase, maxPoints: 3, options: numberedTexts('Варіант', 7) })
}

/**
 * A fresh, coherent exam attempt: generated dates would give a deadline in the past or days ahead, and
 * generated saved answers point at random tasks. Real variants stay on the server (they hold the keys).
 */
export const buildMockExamSession = (variantSlug: string): ExamAttemptSession => {
  const now = new Date()
  const year = Number(/\d{4}/.exec(variantSlug)?.[0] ?? now.getFullYear())
  return getStartExamAttemptResponseMock({
    variant: { slug: variantSlug, title: `НМТ ${year}. Демонстраційний варіант`, year },
    tasks: Array.from({ length: MOCK_EXAM_TASK_COUNT }, (_unused, taskIndex) => buildMockExamTask(taskIndex + 1)),
    savedAnswers: [],
    startedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + MOCK_EXAM_DURATION_MILLISECONDS).toISOString(),
    serverNow: now.toISOString(),
  })
}
