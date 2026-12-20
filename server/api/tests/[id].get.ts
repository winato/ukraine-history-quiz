import {
  testAttemptIdParamsSchema,
  type AnswerDetail,
  type TestAttemptDetail,
} from '#shared/contract/tests'
import { connectToDatabase } from '~~/server/utils/db'
import { parseRouterParams } from '~~/server/utils/contract'
import { requireSessionUserId } from '~~/server/utils/session'
import {
  findOwnedAttempt,
  finalizeExpiredAttempts,
  isInProgress,
  loadIssuedQuestions,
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

export default defineEventHandler(async (event): Promise<TestAttemptDetail> => {
  const userId = await requireSessionUserId(event)
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')

  await connectToDatabase()
  await finalizeExpiredAttempts(userId, new Date())

  const attemptRecord = await findOwnedAttempt(attemptId, userId)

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
      if (!question) throw createError({ statusCode: 500, statusMessage: 'Question data missing' })
      return toAnswerDetail(answer, question)
    }),
  }
})
