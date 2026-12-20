import { saveTestAnswerPayloadSchema, testAttemptIdParamsSchema } from '#shared/contract/tests'
import { connectToDatabase } from '~~/server/utils/db'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import { requireSessionUserId } from '~~/server/utils/session'
import {
  findOwnedAttempt,
  finalizeExpiredAttempts,
  getExpiryCutoff,
  isInProgress,
  timeOutAttempt,
  toActiveAttempt,
  type QuestionRecord,
} from '~~/server/utils/test-attempts'
import { Question } from '~~/server/models/Question'
import { TestAttempt, type TestAttemptRecord } from '~~/server/models/TestAttempt'

const notAcceptingAnswers = (attempt: TestAttemptRecord): Error =>
  createError({
    statusCode: 409,
    statusMessage: attempt.finishReason === 'timeout' ? 'Attempt expired' : 'Attempt already completed',
  })

export default defineEventHandler(async (event): Promise<null> => {
  const userId = await requireSessionUserId(event)
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')
  const { questionId, selectedOptionIndex } = await parseRequestBody(event, saveTestAnswerPayloadSchema)
  const now = new Date()

  await connectToDatabase()
  await finalizeExpiredAttempts(userId, now)

  const attemptRecord = await findOwnedAttempt(attemptId, userId)
  if (!isInProgress(attemptRecord)) throw notAcceptingAnswers(attemptRecord)

  const attempt = toActiveAttempt(attemptRecord)
  const issuedQuestionIndex = attempt.questionIds.findIndex(
    (issuedQuestionId) => issuedQuestionId.toString() === questionId,
  )

  if (issuedQuestionIndex === -1) {
    throw createError({ statusCode: 400, statusMessage: 'Question is not part of this attempt' })
  }

  const issuedQuestionId = attempt.questionIds[issuedQuestionIndex]

  if (selectedOptionIndex !== null) {
    const question = await Question.findById(issuedQuestionId).lean<QuestionRecord>()
    if (!question || selectedOptionIndex >= question.options.length) {
      throw createError({ statusCode: 400, statusMessage: 'Option index out of range' })
    }
  }

  // One pipeline update replaces this question's answer atomically, so concurrent saves can't leave two
  // answers for one question; the filter refuses it once the attempt is completed or past its deadline
  const { matchedCount } = await TestAttempt.updateOne(
    { _id: attempt._id, status: 'in_progress', expiresAt: { $gte: getExpiryCutoff(now) } },
    [
      {
        $set: {
          answers: {
            $concatArrays: [
              { $filter: { input: '$answers', cond: { $ne: ['$$this.questionId', issuedQuestionId] } } },
              [{ questionId: issuedQuestionId, selectedOptionIndex }],
            ],
          },
        },
      },
    ],
  )

  if (matchedCount === 0) {
    // The deadline passed or a submit completed it between the read and the update
    const currentAttempt = await findOwnedAttempt(attemptId, userId)
    const completedAttempt = isInProgress(currentAttempt)
      ? await timeOutAttempt(toActiveAttempt(currentAttempt), now)
      : currentAttempt
    throw notAcceptingAnswers(completedAttempt)
  }

  setResponseStatus(event, 204)
  return null
})
