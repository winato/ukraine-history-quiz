import { getServerSession } from '#auth'
import { z } from 'zod'
import mongoose from 'mongoose'
import { connectToDatabase } from '~~/server/utils/db'
import { Question } from '~~/server/models/Question'
import { TestAttempt } from '~~/server/models/TestAttempt'

const submitAnswerSchema = z.object({
  questionId: z.string().min(1),
  selectedOptionIndex: z.number().int().min(0),
})

const submitTestSchema = z.object({
  answers: z.array(submitAnswerSchema).min(1),
})

export default defineEventHandler(async (event) => {
  const session = await getServerSession(event)

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const rawBody = await readBody(event)
  const parsed = submitTestSchema.safeParse(rawBody)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid request body',
      data: parsed.error.flatten(),
    })
  }

  const { answers } = parsed.data

  await connectToDatabase()

  const questionIds = answers.map((answer) => new mongoose.Types.ObjectId(answer.questionId))
  const questions = await Question.find({ _id: { $in: questionIds } })

  const questionMap = new Map(questions.map((question) => [question._id.toString(), question]))

  const gradedAnswers = answers.map((answer) => {
    const question = questionMap.get(answer.questionId)

    if (!question) {
      throw createError({
        statusCode: 400,
        statusMessage: `Question not found: ${answer.questionId}`,
      })
    }

    const selectedOption = question.options[answer.selectedOptionIndex]
    const isCorrect = selectedOption?.isCorrect ?? false

    return {
      questionId: new mongoose.Types.ObjectId(answer.questionId),
      selectedOptionIndex: answer.selectedOptionIndex,
      isCorrect,
    }
  })

  const score = gradedAnswers.filter((answer) => answer.isCorrect).length
  const userId = (session.user as { id: string }).id

  const testAttempt = await TestAttempt.create({
    userId: new mongoose.Types.ObjectId(userId),
    score,
    totalQuestions: gradedAnswers.length,
    answers: gradedAnswers,
    completedAt: new Date(),
  })

  return {
    id: testAttempt._id.toString(),
    score,
    totalQuestions: gradedAnswers.length,
    percentage: Math.round((score / gradedAnswers.length) * 100),
  }
})
