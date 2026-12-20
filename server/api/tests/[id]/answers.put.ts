import { saveTestAnswerPayloadSchema, testAttemptIdParamsSchema } from '#shared/contract/tests'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import {
  findOwnedAttempt,
  getExpiryCutoff,
  isInProgress,
  timeOutAttempt,
  toActiveAttempt,
  type QuestionRecord,
} from '~~/server/utils/test-attempts'
import { Question } from '~~/server/models/Question'
import { TestAttempt, type TestAttemptRecord } from '~~/server/models/TestAttempt'

// A named alias: inline in `.select(['options']).lean<...>()` this type breaks Nitro's unimport scan,
// which then skips auto-imports (`setResponseStatus`) further down the file
type QuestionOptionsRecord = Pick<QuestionRecord, 'options'>

const notAcceptingAnswers = (attempt: TestAttemptRecord): Error =>
  createError({
    statusCode: 409,
    statusMessage: attempt.finishReason === 'timeout' ? 'Attempt expired' : 'Attempt already completed',
  })

export default defineAttemptHandler(async (event, { owner, now }): Promise<null> => {
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')
  const { questionId, selectedOptionIndex } = await parseRequestBody(event, saveTestAnswerPayloadSchema)

  const attemptRecord = await findOwnedAttempt(attemptId, owner)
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
    // Only the option count matters here; the issued questions are loaded in full elsewhere
    const question = await Question.findById(issuedQuestionId).select(['options']).lean<QuestionOptionsRecord>()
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
    const currentAttempt = await findOwnedAttempt(attemptId, owner)
    const completedAttempt = isInProgress(currentAttempt)
      ? await timeOutAttempt(toActiveAttempt(currentAttempt), now)
      : currentAttempt
    throw notAcceptingAnswers(completedAttempt)
  }

  setResponseStatus(event, 204)
  return null
}, { allowGuest: true })
