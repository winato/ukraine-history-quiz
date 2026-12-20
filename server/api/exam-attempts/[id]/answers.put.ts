import { examAttemptIdParamsSchema, saveExamAnswerPayloadSchema } from '#shared/contract/exams'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import { defineExamAttemptHandler } from '~~/server/utils/exam-attempt-handler'
import {
  assertAnswerFitsVariant,
  completeExamAttemptFromSaved,
  findOwnedExamAttempt,
  getAttemptVariant,
  isExamAttemptInProgress,
} from '~~/server/utils/exam-attempts'
import { getExpiryCutoff } from '~~/server/utils/test-attempts'
import { ExamAttempt, type ExamAttemptRecord } from '~~/server/models/ExamAttempt'

const notAcceptingAnswers = (attempt: ExamAttemptRecord): Error =>
  createError({
    statusCode: 409,
    statusMessage: attempt.finishReason === 'timeout' ? 'Attempt expired' : 'Attempt already completed',
  })

export default defineExamAttemptHandler(async (event, { userId, now }): Promise<null> => {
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
})
