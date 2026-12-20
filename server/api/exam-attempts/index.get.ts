import {
  EXAM_HISTORY_PAGE_SIZE,
  examAttemptListQuerySchema,
  type ExamAttemptPage,
} from '#shared/contract/exams'
import { parseRequestQuery } from '~~/server/utils/contract'
import { defineExamAttemptHandler } from '~~/server/utils/exam-attempt-handler'
import { toCompletedExamAttempt, toExamAttemptSummary } from '~~/server/utils/exam-attempts'
import { afterHistoryCursor, decodeHistoryCursor, encodeHistoryCursor } from '~~/server/utils/history-cursor'
import { ExamAttempt, type ExamAttemptRecord } from '~~/server/models/ExamAttempt'

// Spelled out, not derived from the array: that construct breaks Nitro's unimport scan (see test-attempts.ts)
type ExamSummaryField = 'variantSlug' | 'score' | 'maxScore' | 'finishReason' | 'startedAt' | 'completedAt'

type ExamSummaryRecord = Pick<ExamAttemptRecord, '_id' | ExamSummaryField>

// The list skips `answers`, the bulk of each document
const EXAM_SUMMARY_FIELDS: ReadonlyArray<ExamSummaryField> = [
  'variantSlug',
  'score',
  'maxScore',
  'finishReason',
  'startedAt',
  'completedAt',
]

export default defineExamAttemptHandler(async (event, { userId }): Promise<ExamAttemptPage> => {
  const { cursor: encodedCursor } = parseRequestQuery(event, examAttemptListQuerySchema, 'Invalid cursor')
  const cursor = encodedCursor === undefined ? undefined : decodeHistoryCursor(encodedCursor)
  if (cursor === null) throw createError({ statusCode: 400, statusMessage: 'Invalid cursor' })

  // One extra document tells whether another page exists without a separate count query
  const storedAttempts = await ExamAttempt.find({
    userId,
    status: 'completed',
    ...(cursor ? afterHistoryCursor(cursor) : {}),
  })
    .sort({ completedAt: -1, _id: -1 })
    .limit(EXAM_HISTORY_PAGE_SIZE + 1)
    .select([...EXAM_SUMMARY_FIELDS])
    .lean<Array<ExamSummaryRecord>>()

  const pageAttempts = storedAttempts.slice(0, EXAM_HISTORY_PAGE_SIZE).map(toCompletedExamAttempt)
  const lastPageAttempt = pageAttempts.at(-1)
  const hasNextPage = storedAttempts.length > EXAM_HISTORY_PAGE_SIZE && lastPageAttempt !== undefined

  return {
    items: pageAttempts.map(toExamAttemptSummary),
    nextCursor: hasNextPage
      ? encodeHistoryCursor({ completedAt: lastPageAttempt.completedAt, attemptId: lastPageAttempt._id })
      : null,
  }
})
