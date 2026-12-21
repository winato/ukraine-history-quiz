import { testAttemptIdParamsSchema, type TestAttemptDetail } from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRouterParams } from '~~/server/utils/contract'
import {
  finalizeExpiredAttempts,
  findOwnedAttempt,
  isInProgress,
  loadAnswerDetails,
} from '~~/server/utils/quiz-attempts'
import { toTestAttemptSummary } from '~~/server/utils/quiz-mappers'

export default defineAttemptHandler(async (event, { owner }): Promise<TestAttemptDetail> => {
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')

  const attempt = await findOwnedAttempt(attemptId, owner)

  // The detail reveals correct answers, so it must not be readable before the attempt is finished
  if (isInProgress(attempt)) throw apiError('ATTEMPT_IN_PROGRESS')

  return {
    ...toTestAttemptSummary(attempt),
    shareToken: attempt.shareToken ?? null,
    answers: await loadAnswerDetails(attempt.answers),
  }
}, { finalize: finalizeExpiredAttempts, allowGuest: true })
