import {
  examAttemptIdParamsSchema,
  submitExamAttemptPayloadSchema,
  type ExamAttemptSummary,
} from '#shared/contract/exams'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { isPastSubmitDeadline, resolveFinishReason } from '~~/server/utils/attempt-lifecycle'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import {
  assertAnswerFitsVariant,
  completeExamAttempt,
  completeExamAttemptFromSaved,
  finalizeExpiredExamAttempts,
  findOwnedExamAttempt,
  getAttemptVariant,
  isExamAttemptInProgress,
  toCompletedExamAttempt,
  toExamAttemptSummary,
} from '~~/server/utils/exam-attempts'

export default defineAttemptHandler(async (event, { owner, now }): Promise<ExamAttemptSummary> => {
  const { id: attemptId } = parseRouterParams(event, examAttemptIdParamsSchema, 'Invalid attempt ID')
  const { answers } = await parseRequestBody(event, submitExamAttemptPayloadSchema)

  // A late submit finds its attempt already timed out by `defineAttemptHandler` and gets that result
  const attempt = await findOwnedExamAttempt(attemptId, owner.userId)

  // Idempotent: a double click, an auto-submit racing a manual one or a retry gets the stored result
  if (!isExamAttemptInProgress(attempt)) return toExamAttemptSummary(toCompletedExamAttempt(attempt))

  // Late (the deadline passed after finalization ran): the body is ignored, saved answers are graded
  if (isPastSubmitDeadline(attempt, now)) {
    return toExamAttemptSummary(await completeExamAttemptFromSaved(attempt, 'timeout', now))
  }

  const answeredTaskNumbers = answers.map((answer) => answer.taskNumber)
  if (new Set(answeredTaskNumbers).size !== answeredTaskNumbers.length) {
    throw apiError('INVALID_SUBMISSION', { statusMessage: 'Duplicate task in answers' })
  }

  const variant = getAttemptVariant(attempt)
  answers.forEach((answer) => assertAnswerFitsVariant(variant, answer))

  const finishReason = resolveFinishReason(attempt.expiresAt, now)
  return toExamAttemptSummary(await completeExamAttempt({ attempt, variant, answers, finishReason, now }))
}, { finalize: finalizeExpiredExamAttempts })
