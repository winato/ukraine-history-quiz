import { getServerSession } from '#auth'
import type { QuestionResponse } from '#shared/contract/questions'
import { connectToDatabase } from '~~/server/utils/db'
import { Question, type QuestionDocument } from '~~/server/models/Question'

const QUIZ_QUESTION_COUNT = 10

const toQuestionResponse = (question: QuestionDocument): QuestionResponse => ({
  id: question._id.toString(),
  text: question.text,
  // Strip isCorrect from options before sending to client
  options: question.options.map((option) => ({ text: option.text })),
  category: question.category,
  difficulty: question.difficulty,
})

export default defineEventHandler(async (event): Promise<Array<QuestionResponse>> => {
  const session = await getServerSession(event)

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  await connectToDatabase()

  const allQuestions = await Question.find({}).lean()

  const shuffledQuestions = [...allQuestions].sort(() => Math.random() - 0.5)
  const selectedQuestions = shuffledQuestions.slice(0, QUIZ_QUESTION_COUNT)

  return selectedQuestions.map((question) =>
    toQuestionResponse(question as unknown as QuestionDocument),
  )
})
