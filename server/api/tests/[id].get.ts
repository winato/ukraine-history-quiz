import { getServerSession } from '#auth'
import mongoose from 'mongoose'
import {
  testAttemptIdParamsSchema,
  type AnswerDetail,
  type TestAttemptDetail,
} from '#shared/contract/tests'
import { connectToDatabase } from '~~/server/utils/db'
import { parseRouterParams } from '~~/server/utils/contract'
import { TestAttempt, type TestAttemptDocument } from '~~/server/models/TestAttempt'
import { Question, type QuestionDocument } from '~~/server/models/Question'

export default defineEventHandler(async (event): Promise<TestAttemptDetail> => {
  const session = await getServerSession(event)

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')

  await connectToDatabase()

  const userId = (session.user as { id: string }).id

  const attempt = await TestAttempt.findOne({
    _id: attemptId,
    userId: new mongoose.Types.ObjectId(userId),
  }).lean()

  if (!attempt) {
    throw createError({ statusCode: 404, statusMessage: 'Test attempt not found' })
  }

  const typedAttempt = attempt as unknown as TestAttemptDocument
  const questionIds = typedAttempt.answers.map((answer) => answer.questionId)
  const questions = await Question.find({ _id: { $in: questionIds } }).lean()

  const questionMap = new Map(
    questions.map((question) => [
      question._id.toString(),
      question as unknown as QuestionDocument,
    ]),
  )

  const answerDetails: Array<AnswerDetail> = typedAttempt.answers.map((answer) => {
    const question = questionMap.get(answer.questionId.toString())

    if (!question) {
      throw createError({ statusCode: 500, statusMessage: 'Question data missing' })
    }

    const correctOptionIndex = question.options.findIndex((option) => option.isCorrect)

    return {
      questionText: question.text,
      options: question.options.map((option) => ({ text: option.text })),
      selectedOptionIndex: answer.selectedOptionIndex,
      correctOptionIndex,
      isCorrect: answer.isCorrect,
    }
  })

  return {
    id: typedAttempt._id.toString(),
    score: typedAttempt.score,
    totalQuestions: typedAttempt.totalQuestions,
    percentage: Math.round((typedAttempt.score / typedAttempt.totalQuestions) * 100),
    completedAt: typedAttempt.completedAt.toISOString(),
    answers: answerDetails,
  }
})
