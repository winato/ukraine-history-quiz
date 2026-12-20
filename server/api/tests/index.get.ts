import {
  TEST_HISTORY_PAGE_SIZE,
  testAttemptListQuerySchema,
  type TestAttemptPage,
} from '#shared/contract/tests'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRequestQuery } from '~~/server/utils/contract'
import { loadHistoryPage } from '~~/server/utils/history-page'
import {
  ATTEMPT_SUMMARY_FIELDS,
  finalizeExpiredAttempts,
  toCompletedAttempt,
  type AttemptSummaryRecord,
} from '~~/server/utils/quiz-attempts'
import { toTestAttemptSummary } from '~~/server/utils/quiz-mappers'
import { TestAttempt } from '~~/server/models/TestAttempt'

export default defineAttemptHandler(async (event, { owner }): Promise<TestAttemptPage> => {
  const { cursor } = parseRequestQuery(event, testAttemptListQuerySchema, 'Invalid cursor')

  return loadHistoryPage({
    model: TestAttempt,
    // `$ne` rather than `'completed'`: legacy documents have no status and are always completed
    filter: { userId: owner.userId, status: { $ne: 'in_progress' } },
    fields: ATTEMPT_SUMMARY_FIELDS,
    pageSize: TEST_HISTORY_PAGE_SIZE,
    cursor,
    toCompleted: (storedAttempt: AttemptSummaryRecord) => toCompletedAttempt(storedAttempt),
    toItem: toTestAttemptSummary,
  })
}, { finalize: finalizeExpiredAttempts })
