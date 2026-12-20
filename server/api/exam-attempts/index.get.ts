import {
  EXAM_HISTORY_PAGE_SIZE,
  examAttemptListQuerySchema,
  type ExamAttemptPage,
} from '#shared/contract/exams'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRequestQuery } from '~~/server/utils/contract'
import {
  finalizeExpiredExamAttempts,
  toCompletedExamAttempt,
  toExamAttemptSummary,
} from '~~/server/utils/exam-attempts'
import { loadHistoryPage } from '~~/server/utils/history-page'
import { ExamAttempt, type ExamAttemptRecord } from '~~/server/models/ExamAttempt'

// Spelled out, not derived from the array: that construct breaks Nitro's unimport scan (see quiz-attempts.ts)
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

export default defineAttemptHandler(async (event, { owner }): Promise<ExamAttemptPage> => {
  const { cursor } = parseRequestQuery(event, examAttemptListQuerySchema, 'Invalid cursor')

  return loadHistoryPage({
    model: ExamAttempt,
    filter: { userId: owner.userId, status: 'completed' },
    fields: EXAM_SUMMARY_FIELDS,
    pageSize: EXAM_HISTORY_PAGE_SIZE,
    cursor,
    toCompleted: (storedAttempt: ExamSummaryRecord) => toCompletedExamAttempt(storedAttempt),
    toItem: toExamAttemptSummary,
  })
}, { finalize: finalizeExpiredExamAttempts })
