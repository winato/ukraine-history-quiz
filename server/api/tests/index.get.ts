import type { TestAttemptSummary } from '#shared/contract/tests'
import { connectToDatabase } from '~~/server/utils/db'
import { requireSessionUserId } from '~~/server/utils/session'
import {
  finalizeExpiredAttempts,
  toCompletedAttempt,
  toTestAttemptSummary,
} from '~~/server/utils/test-attempts'
import { TestAttempt, type TestAttemptRecord } from '~~/server/models/TestAttempt'

export default defineEventHandler(async (event): Promise<Array<TestAttemptSummary>> => {
  const userId = await requireSessionUserId(event)

  await connectToDatabase()
  await finalizeExpiredAttempts(userId, new Date())

  // `$ne` rather than `'completed'`: legacy documents have no status and are always completed
  const attempts = await TestAttempt.find({ userId, status: { $ne: 'in_progress' } })
    .sort({ completedAt: -1 })
    .lean<Array<TestAttemptRecord>>()

  return attempts.map((attempt) => toTestAttemptSummary(toCompletedAttempt(attempt)))
})
