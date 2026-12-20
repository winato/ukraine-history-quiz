import { examAttemptIdParamsSchema, saveExamAnswerPayloadSchema } from '#shared/contract/exams'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { getExpiryCutoff } from '~~/server/utils/attempt-lifecycle'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import {
  assertAnswerFitsVariant,
  completeExamAttemptFromSaved,
  finalizeExpiredExamAttempts,
  findOwnedExamAttempt,
  getAttemptVariant,
  isExamAttemptInProgress,
} from '~~/server/utils/exam-attempts'
import { ExamAttempt, type ExamAttemptRecord } from '~~/server/models/ExamAttempt'

const notAcceptingAnswers = (attempt: ExamAttemptRecord): Error =>
  apiError(attempt.finishReason === 'timeout' ? 'ATTEMPT_EXPIRED' : 'ATTEMPT_COMPLETED')

export default defineAttemptHandler(async (event, { owner, now }): Promise<null> => {
  const { userId } = owner
  const { id: attemptId } = parseRouterParams(event, examAttemptIdParamsSchema, 'Invalid attempt ID')
  const answer = await parseRequestBody(event, saveExamAnswerPayloadSchema)

  const attempt = await findOwnedExamAttempt(attemptId, userId)
  if (!isExamAttemptInProgress(attempt)) throw notAcceptingAnswers(attempt)

  assertAnswerFitsVariant(getAttemptVariant(attempt), answer)

  // One pipeline update replaces this task's answer atomically, so concurrent saves can't leave two answers
  // for one task; the filter refuses it once the attempt is completed or past its deadline
  const { matchedCount } = await ExamAttempt.updateOne(
    { _id: attempt._id, status: 'in_progress', expiresAt: { $gte: getExpiryCutoff(now) } },
    [
      {
        $set: {
          answers: {
            $concatArrays: [
              { $filter: { input: '$answers', cond: { $ne: ['$$this.taskNumber', answer.taskNumber] } } },
              [answer],
            ],
          },
        },
      },
    ],
  )

  if (matchedCount === 0) {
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
