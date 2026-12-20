import {
  examAttemptIdParamsSchema,
  submitExamAttemptPayloadSchema,
  type ExamAttemptSummary,
} from '#shared/contract/exams'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import { defineExamAttemptHandler } from '~~/server/utils/exam-attempt-handler'
import {
  assertAnswerFitsVariant,
  completeExamAttempt,
  completeExamAttemptFromSaved,
  findOwnedExamAttempt,
  getAttemptVariant,
  isExamAttemptInProgress,
  isPastExamSubmitDeadline,
  toCompletedExamAttempt,
  toExamAttemptSummary,
} from '~~/server/utils/exam-attempts'

export default defineExamAttemptHandler(async (event, { userId, now }): Promise<ExamAttemptSummary> => {
  const { id: attemptId } = parseRouterParams(event, examAttemptIdParamsSchema, 'Invalid attempt ID')
  const { answers } = await parseRequestBody(event, submitExamAttemptPayloadSchema)

  // A late submit finds its attempt already timed out by `defineExamAttemptHandler` and gets that result
  const attempt = await findOwnedExamAttempt(attemptId, userId)

  // Idempotent: a double click, an auto-submit racing a manual one or a retry gets the stored result
  if (!isExamAttemptInProgress(attempt)) return toExamAttemptSummary(toCompletedExamAttempt(attempt))

  // Late (the deadline passed after finalization ran): the body is ignored, saved answers are graded
  if (isPastExamSubmitDeadline(attempt, now)) {
    return toExamAttemptSummary(await completeExamAttemptFromSaved(attempt, 'timeout', now))
  }

  const answeredTaskNumbers = answers.map((answer) => answer.taskNumber)
  if (new Set(answeredTaskNumbers).size !== answeredTaskNumbers.length) {
    throw createError({ statusCode: 400, statusMessage: 'Duplicate task in answers' })
  }

  const variant = getAttemptVariant(attempt)
  answers.forEach((answer) => assertAnswerFitsVariant(variant, answer))

  // Inside the grace period the body still counts (the client's auto-submit at 0:00, delayed by the network),
  // but the attempt ran out of time, so it is recorded as a timeout ending at its deadline
  const finishReason = now > attempt.expiresAt ? 'timeout' : 'submitted'
  return toExamAttemptSummary(await completeExamAttempt({ attempt, variant, answers, finishReason, now }))
})
