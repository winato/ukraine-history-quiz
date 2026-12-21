import { examAttemptIdParamsSchema, saveExamAnswerPayloadSchema } from '#shared/contract/exams'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { notAcceptingAnswers, replaceSavedAnswer } from '~~/server/utils/attempt-lifecycle'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import {
  assertAnswerFitsVariant,
  completeExamAttemptFromSaved,
  finalizeExpiredExamAttempts,
  findOwnedExamAttempt,
  getAttemptVariant,
  isExamAttemptInProgress,
} from '~~/server/utils/exam-attempts'
import { ExamAttempt } from '~~/server/models/ExamAttempt'

export default defineAttemptHandler(async (event, { owner, now }): Promise<null> => {
  const { userId } = owner
  const { id: attemptId } = parseRouterParams(event, examAttemptIdParamsSchema, 'Invalid attempt ID')
  const answer = await parseRequestBody(event, saveExamAnswerPayloadSchema)

  const attempt = await findOwnedExamAttempt(attemptId, userId)
  if (!isExamAttemptInProgress(attempt)) throw notAcceptingAnswers(attempt)

  assertAnswerFitsVariant(getAttemptVariant(attempt), answer)

  const isAnswerSaved = await replaceSavedAnswer(ExamAttempt, attempt, { answer, keyField: 'taskNumber', now })

  if (!isAnswerSaved) {
    // The deadline passed or a submit completed it between the read and the update
    const currentAttempt = await findOwnedExamAttempt(attemptId, userId)
    const completedAttempt = isExamAttemptInProgress(currentAttempt)
      ? await completeExamAttemptFromSaved(currentAttempt, 'timeout', now)
      : currentAttempt
    throw notAcceptingAnswers(completedAttempt)
  }

  setResponseStatus(event, 204)
  return null
}, { finalize: finalizeExpiredExamAttempts })
