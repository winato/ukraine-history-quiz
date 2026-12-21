import { testAttemptIdParamsSchema } from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRouterParams } from '~~/server/utils/contract'
import { finalizeExpiredAttempts } from '~~/server/utils/quiz-attempts'
import { TestAttempt } from '~~/server/models/TestAttempt'

// Idempotent: revoking an attempt that isn't shared is a 204 too
export default defineAttemptHandler(async (event, { owner }): Promise<null> => {
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')

  const revokedAttempt = await TestAttempt.findOneAndUpdate(
    { _id: attemptId, userId: owner.userId },
    { $unset: { shareToken: 1 } },
  ).lean()

  if (!revokedAttempt) throw apiError('ATTEMPT_NOT_FOUND')

  setResponseStatus(event, 204)
  return null
}, { finalize: finalizeExpiredAttempts })
