import type { TestAttemptSummary } from '#shared/contract/tests'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import {
  ATTEMPT_SUMMARY_FIELDS,
  toCompletedAttempt,
  toTestAttemptSummary,
  type AttemptSummaryRecord,
} from '~~/server/utils/test-attempts'
import { TestAttempt } from '~~/server/models/TestAttempt'

export default defineAttemptHandler(async (_event, { userId }): Promise<Array<TestAttemptSummary>> => {
  // `$ne` rather than `'completed'`: legacy documents have no status and are always completed
  const attempts = await TestAttempt.find({ userId, status: { $ne: 'in_progress' } })
    .sort({ completedAt: -1 })
    .select([...ATTEMPT_SUMMARY_FIELDS])
    .lean<Array<AttemptSummaryRecord>>()

  return attempts.map((attempt) => toTestAttemptSummary(toCompletedAttempt(attempt)))
})
