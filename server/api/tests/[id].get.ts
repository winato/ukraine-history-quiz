import {
  testAttemptIdParamsSchema,
  type AnswerDetail,
  type TestAttemptDetail,
} from '#shared/contract/tests'
import { parseRouterParams } from '~~/server/utils/contract'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import {
  findOwnedAttempt,
  isInProgress,
  loadIssuedQuestions,
  questionDataMissing,
  toCompletedAttempt,
  toTestAttemptSummary,
  type QuestionRecord,
} from '~~/server/utils/test-attempts'
import type { AnswerRecord } from '~~/server/models/TestAttempt'

const toAnswerDetail = (answer: AnswerRecord, question: QuestionRecord): AnswerDetail => ({
  questionText: question.text,
  options: question.options.map((option) => ({ text: option.text })),
  selectedOptionIndex: answer.selectedOptionIndex ?? null,
  correctOptionIndex: question.options.findIndex((option) => option.isCorrect),
  isCorrect: answer.isCorrect ?? false,
})

export default defineAttemptHandler(async (event, { owner }): Promise<TestAttemptDetail> => {
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')

  const attemptRecord = await findOwnedAttempt(attemptId, owner)

  // The detail reveals correct answers, so it must not be readable before the attempt is finished
  if (isInProgress(attemptRecord)) {
    throw createError({ statusCode: 409, statusMessage: 'Test attempt in progress' })
  }

  const attempt = toCompletedAttempt(attemptRecord)
  const questions = await loadIssuedQuestions(attempt.answers.map((answer) => answer.questionId))

  return {
    ...toTestAttemptSummary(attempt),
    answers: attempt.answers.map((answer, answerIndex) => {
      const question = questions[answerIndex]
      if (!question) throw questionDataMissing()
      return toAnswerDetail(answer, question)
    }),
  }
}, { allowGuest: true })
