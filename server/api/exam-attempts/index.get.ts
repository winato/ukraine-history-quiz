import {
  EXAM_HISTORY_PAGE_SIZE,
  examAttemptListQuerySchema,
  type ExamAttemptPage,
} from '#shared/contract/exams'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRequestQuery } from '~~/server/utils/contract'
import {
  EXAM_SUMMARY_FIELDS,
  finalizeExpiredExamAttempts,
  toCompletedExamAttempt,
  toExamAttemptSummary,
  type StoredExamSummaryRecord,
} from '~~/server/utils/exam-attempts'
import { loadHistoryPage } from '~~/server/utils/history-page'
import { ExamAttempt } from '~~/server/models/ExamAttempt'

export default defineAttemptHandler(async (event, { owner }): Promise<ExamAttemptPage> => {
  const { cursor } = parseRequestQuery(event, examAttemptListQuerySchema, 'Invalid cursor')

  return loadHistoryPage({
    model: ExamAttempt,
    filter: { userId: owner.userId, status: 'completed' },
    fields: EXAM_SUMMARY_FIELDS,
    pageSize: EXAM_HISTORY_PAGE_SIZE,
    cursor,
    toCompleted: (storedAttempt: StoredExamSummaryRecord) => toCompletedExamAttempt(storedAttempt),
    toItem: toExamAttemptSummary,
  })
}, { finalize: finalizeExpiredExamAttempts })
