import type { ExamTask, ExamTaskType, ExamVariantData } from './exam-data.types'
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
