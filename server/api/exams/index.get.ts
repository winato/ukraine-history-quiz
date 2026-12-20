import type { ExamVariantSummary } from '#shared/contract/exams'
import { EXAM_VARIANTS, getTaskMaxPoints } from '~~/server/data/exams'
import { defineExamAttemptHandler } from '~~/server/utils/exam-attempt-handler'
import { getExamDurationSeconds, toExamVariantRef } from '~~/server/utils/exam-attempts'
import { ExamAttempt, type ExamAttemptRecord } from '~~/server/models/ExamAttempt'

interface BestScoreRow {
  readonly _id: string
  readonly bestScore: number
}

// A named alias: inline in `.lean<...>()` a `Pick` breaks Nitro's unimport scan (see answers.put.ts of the quiz)
type ActiveExamAttemptRef = Pick<ExamAttemptRecord, '_id' | 'variantSlug'>

export default defineExamAttemptHandler(async (_event, { userId }): Promise<Array<ExamVariantSummary>> => {
  const [activeAttempt, bestScoreRows] = await Promise.all([
    ExamAttempt.findOne({ userId, status: 'in_progress' }).select(['variantSlug']).lean<ActiveExamAttemptRef>(),
    ExamAttempt.aggregate<BestScoreRow>([
      { $match: { userId, status: 'completed' } },
      { $sort: { score: -1 } },
      { $group: { _id: '$variantSlug', bestScore: { $first: '$score' } } },
    ]),
  ])
  const bestScoreBySlug = new Map(bestScoreRows.map((bestScoreRow) => [bestScoreRow._id, bestScoreRow.bestScore]))
  const durationSeconds = getExamDurationSeconds()

  return EXAM_VARIANTS.map((variant): ExamVariantSummary => {
    const bestScore = bestScoreBySlug.get(variant.slug)
    const isActiveVariant = activeAttempt?.variantSlug === variant.slug
    return {
      ...toExamVariantRef(variant),
      taskCount: variant.tasks.length,
      maxPoints: variant.tasks.reduce((total, task) => total + getTaskMaxPoints(task), 0),
      durationSeconds,
      ...(isActiveVariant ? { activeAttemptId: activeAttempt._id.toString() } : {}),
      ...(bestScore === undefined ? {} : { bestScore }),
    }
  })
})
