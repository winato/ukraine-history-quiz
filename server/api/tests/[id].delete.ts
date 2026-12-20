import { testAttemptIdParamsSchema } from '#shared/contract/tests'
import { connectToDatabase } from '~~/server/utils/db'
import { parseRouterParams } from '~~/server/utils/contract'
import { requireSessionUserId } from '~~/server/utils/session'
import { finalizeExpiredAttempts } from '~~/server/utils/test-attempts'
import { TestAttempt } from '~~/server/models/TestAttempt'

// Also deletes an in-progress attempt: that is how a user abandons it
export default defineEventHandler(async (event): Promise<null> => {
  const userId = await requireSessionUserId(event)
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')

  await connectToDatabase()
  await finalizeExpiredAttempts(userId, new Date())

  // Filtering by userId as well as _id means another user's attempt is reported as 404,
  // so the endpoint never reveals whether a foreign attempt ID exists
  const { deletedCount } = await TestAttempt.deleteOne({ _id: attemptId, userId })

  if (deletedCount === 0) {
    throw createError({ statusCode: 404, statusMessage: 'Test attempt not found' })
  }

  setResponseStatus(event, 204)
  return null
})
