import {
  TEST_HISTORY_PAGE_SIZE,
  testAttemptListQuerySchema,
  type TestAttemptPage,
} from '#shared/contract/tests'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRequestQuery } from '~~/server/utils/contract'
import { afterHistoryCursor, decodeHistoryCursor, encodeHistoryCursor } from '~~/server/utils/history-cursor'
import {
  ATTEMPT_SUMMARY_FIELDS,
  toCompletedAttempt,
  toTestAttemptSummary,
  type AttemptSummaryRecord,
} from '~~/server/utils/test-attempts'
import { TestAttempt } from '~~/server/models/TestAttempt'

export default defineAttemptHandler(async (event, { owner }): Promise<TestAttemptPage> => {
  const { cursor: encodedCursor } = parseRequestQuery(event, testAttemptListQuerySchema, 'Invalid cursor')
  const cursor = encodedCursor === undefined ? undefined : decodeHistoryCursor(encodedCursor)
  if (cursor === null) throw createError({ statusCode: 400, statusMessage: 'Invalid cursor' })

  // `$ne` rather than `'completed'`: legacy documents have no status and are always completed.
  // One extra document tells whether another page exists without a separate count query
  const storedAttempts = await TestAttempt.find({
    userId: owner.userId,
    status: { $ne: 'in_progress' },
    ...(cursor ? afterHistoryCursor(cursor) : {}),
  })
    .sort({ completedAt: -1, _id: -1 })
    .limit(TEST_HISTORY_PAGE_SIZE + 1)
    .select([...ATTEMPT_SUMMARY_FIELDS])
    .lean<Array<AttemptSummaryRecord>>()

  const pageAttempts = storedAttempts.slice(0, TEST_HISTORY_PAGE_SIZE).map(toCompletedAttempt)
  const lastPageAttempt = pageAttempts.at(-1)
  const hasNextPage = storedAttempts.length > TEST_HISTORY_PAGE_SIZE && lastPageAttempt !== undefined

  return {
    items: pageAttempts.map(toTestAttemptSummary),
    nextCursor: hasNextPage
      ? encodeHistoryCursor({ completedAt: lastPageAttempt.completedAt, attemptId: lastPageAttempt._id })
      : null,
  }
})
