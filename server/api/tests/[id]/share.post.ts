import { randomBytes } from 'node:crypto'
import { testAttemptIdParamsSchema, type ShareLink } from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRouterParams } from '~~/server/utils/contract'
import { finalizeExpiredAttempts, findOwnedAttempt } from '~~/server/utils/quiz-attempts'
import { TestAttempt, type CompletedTestAttempt } from '~~/server/models/TestAttempt'

// The token is the only protection of the public page, so it has to be unguessable
const SHARE_TOKEN_BYTES = 24

// Users only: a guest's result is deleted after 7 days, which would break the link
export default defineAttemptHandler(async (event, { owner }): Promise<ShareLink> => {
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')
  const newToken = randomBytes(SHARE_TOKEN_BYTES).toString('base64url')

  // One atomic update that keeps an existing token: concurrent requests all get the same link
  const sharedAttempt = await TestAttempt.findOneAndUpdate(
    { _id: attemptId, userId: owner.userId, status: 'completed' },
    [{ $set: { shareToken: { $ifNull: ['$shareToken', newToken] } } }],
    { new: true },
  ).lean<CompletedTestAttempt>()

  if (!sharedAttempt?.shareToken) {
    // 404 unless the attempt exists, and then it can only be in progress
    await findOwnedAttempt(attemptId, owner)
    throw apiError('ATTEMPT_IN_PROGRESS')
  }

  return { token: sharedAttempt.shareToken }
}, { finalize: finalizeExpiredAttempts })
