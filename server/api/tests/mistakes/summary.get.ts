import type { MistakesSummary } from '#shared/contract/tests'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { findMistakeQuestionIds } from '~~/server/utils/mistakes'
import { finalizeExpiredAttempts } from '~~/server/utils/quiz-attempts'

// An attempt handler, so an attempt that just timed out is graded before its mistakes are counted
export default defineAttemptHandler(async (_event, { owner }): Promise<MistakesSummary> => {
  const mistakeQuestionIds = await findMistakeQuestionIds(owner.userId)
  return { count: mistakeQuestionIds.length }
}, { finalize: finalizeExpiredAttempts })
