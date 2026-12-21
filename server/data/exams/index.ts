import type { ExamTaskType } from '#shared/contract/exams'
import type { ExamTask, ExamVariantData } from './exam-data.types'
import { NMT_2023_DEMO } from './nmt-2023-demo'
import { NMT_2024_DEMO } from './nmt-2024-demo'
import { NMT_2025_DEMO } from './nmt-2025-demo'
import { NMT_2026_DEMO } from './nmt-2026-demo'

/** Newest first: the first one is the default on the exam page. */
export const EXAM_VARIANTS: ReadonlyArray<ExamVariantData> = [NMT_2026_DEMO, NMT_2025_DEMO, NMT_2024_DEMO, NMT_2023_DEMO]

/** Points per task type, as in the НМТ scoring rules; a full variant adds up to 54. */
export const EXAM_TASK_MAX_POINTS: Readonly<Record<ExamTaskType, number>> = {
  single: 1,
  matching: 4,
  ordering: 3,
  multiple: 3,
}

export const getTaskMaxPoints = (task: ExamTask): number => EXAM_TASK_MAX_POINTS[task.type]

const sumTaskMaxPoints = (variant: ExamVariantData): number =>
  variant.tasks.reduce((total, task) => total + getTaskMaxPoints(task), 0)

// Variants are static data: the total is computed once per variant, not on every request
const MAX_POINTS_BY_SLUG: ReadonlyMap<string, number> = new Map(
  EXAM_VARIANTS.map((variant) => [variant.slug, sumTaskMaxPoints(variant)]),
)

/** The variant's full score (54 for every НМТ variant so far). */
export const getVariantMaxPoints = (variant: ExamVariantData): number =>
  MAX_POINTS_BY_SLUG.get(variant.slug) ?? sumTaskMaxPoints(variant)
