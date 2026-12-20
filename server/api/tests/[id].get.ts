import { testAttemptIdParamsSchema, type TestAttemptDetail } from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRouterParams } from '~~/server/utils/contract'
import {
  finalizeExpiredAttempts,
  findOwnedAttempt,
  isInProgress,
  loadIssuedQuestions,
  toCompletedAttempt,
} from '~~/server/utils/quiz-attempts'
import { toAnswerDetail, toTestAttemptSummary } from '~~/server/utils/quiz-mappers'

export default defineAttemptHandler(async (event, { owner }): Promise<TestAttemptDetail> => {
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')

  const attemptRecord = await findOwnedAttempt(attemptId, owner)

  // The detail reveals correct answers, so it must not be readable before the attempt is finished
  if (isInProgress(attemptRecord)) throw apiError('ATTEMPT_IN_PROGRESS')

  const attempt = toCompletedAttempt(attemptRecord)
  const questions = await loadIssuedQuestions(attempt.answers.map((answer) => answer.questionId))

  return {
    ...toTestAttemptSummary(attempt),
    answers: attempt.answers.map((answer, answerIndex) => {
      const question = questions[answerIndex]
      if (!question) throw apiError('DATA_MISSING', { statusMessage: 'Question data missing' })
      return toAnswerDetail(answer, question)
    }),
  }
}, { finalize: finalizeExpiredAttempts, allowGuest: true })
