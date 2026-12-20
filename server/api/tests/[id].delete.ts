import { testAttemptIdParamsSchema } from '#shared/contract/tests'
import { parseRouterParams } from '~~/server/utils/contract'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { attemptNotFound } from '~~/server/utils/test-attempts'
import { TestAttempt } from '~~/server/models/TestAttempt'

// Also deletes an in-progress attempt: that is how a user abandons it. Users only: guests get 401
export default defineAttemptHandler(async (event, { owner }): Promise<null> => {
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')

  // Filtering by userId as well as _id means another user's attempt is reported as 404,
  // so the endpoint never reveals whether a foreign attempt ID exists
  const { deletedCount } = await TestAttempt.deleteOne({ _id: attemptId, userId: owner.userId })

  if (deletedCount === 0) throw attemptNotFound()

  setResponseStatus(event, 204)
  return null
})
