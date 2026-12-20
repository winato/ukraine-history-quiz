import { saveTestAnswerPayloadSchema, testAttemptIdParamsSchema } from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { getExpiryCutoff } from '~~/server/utils/attempt-lifecycle'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import {
  completeAttemptFromSaved,
  finalizeExpiredAttempts,
  findOwnedAttempt,
  isInProgress,
  toActiveAttempt,
} from '~~/server/utils/quiz-attempts'
import type { QuestionRecord } from '~~/server/utils/quiz-grading'
import { Question } from '~~/server/models/Question'
import { TestAttempt, type TestAttemptRecord } from '~~/server/models/TestAttempt'

// A named alias: inline in `.select(['options']).lean<...>()` this type breaks Nitro's unimport scan,
// which then skips auto-imports (`setResponseStatus`) further down the file
type QuestionOptionsRecord = Pick<QuestionRecord, 'options'>

const notAcceptingAnswers = (attempt: TestAttemptRecord): Error =>
  apiError(attempt.finishReason === 'timeout' ? 'ATTEMPT_EXPIRED' : 'ATTEMPT_COMPLETED')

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
    throw apiError('INVALID_SUBMISSION', { statusMessage: 'Question is not part of this attempt' })
  }

  const issuedQuestionId = attempt.questionIds[issuedQuestionIndex]

  if (selectedOptionIndex !== null) {
    // Only the option count matters here; the issued questions are loaded in full elsewhere
    const question = await Question.findById(issuedQuestionId).select(['options']).lean<QuestionOptionsRecord>()
    if (!question || selectedOptionIndex >= question.options.length) {
      throw apiError('INVALID_SUBMISSION', { statusMessage: 'Option index out of range' })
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
      ? await completeAttemptFromSaved(toActiveAttempt(currentAttempt), 'timeout', now)
      : currentAttempt
    throw notAcceptingAnswers(completedAttempt)
  }

  setResponseStatus(event, 204)
  return null
}, { finalize: finalizeExpiredAttempts, allowGuest: true })
