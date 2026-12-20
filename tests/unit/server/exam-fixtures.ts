import type { ExamAnswer } from '#shared/contract/exams'
import type { ExamTask } from '~~/server/data/exams/exam-data.types'
import { NMT_2026_DEMO } from '~~/server/data/exams/nmt-2026-demo'

/** The variant exam handler specs run against: real data, so specs also catch mappers that drift from it. */
export const SPEC_EXAM_VARIANT = NMT_2026_DEMO

/** The answer the key gives for `task`: full points. */
export const buildKeyAnswer = (task: ExamTask): ExamAnswer => {
  if (task.type === 'single') return { taskNumber: task.number, type: 'single', optionIndex: task.answer }
  if (task.type === 'matching') return { taskNumber: task.number, type: 'matching', optionIndexes: [...task.answer] }
  if (task.type === 'ordering') return { taskNumber: task.number, type: 'ordering', eventIndexes: [...task.answer] }
  return { taskNumber: task.number, type: 'multiple', markedOptionIndexes: [...task.answer] }
}

export const findSpecTask = <Type extends ExamTask['type']>(type: Type): Extract<ExamTask, { type: Type }> => {
  const task = SPEC_EXAM_VARIANT.tasks.find(
    (variantTask): variantTask is Extract<ExamTask, { type: Type }> => variantTask.type === type,
  )
  if (!task) throw new Error(`The spec variant has no ${type} task`)
  return task
}
