import { getServerSession } from '#auth'
import { connectToDatabase } from '~~/server/utils/db'
import { Question, type QuestionDocument } from '~~/server/models/Question'

export interface QuestionResponse {
  id: string
  text: string
  options: Array<{ text: string }>
  category: string
  difficulty: string
}

const toQuestionResponse = (question: QuestionDocument): QuestionResponse => ({
  id: question._id.toString(),
  text: question.text,
  // Strip isCorrect from options before sending to client
  options: question.options.map((opt) => ({ text: opt.text })),
  category: question.category,
  difficulty: question.difficulty,
})

export default defineEventHandler(async (event) => {
  const session = await getServerSession(event)

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  await connectToDatabase()

  const allQuestions = await Question.find({}).lean()

  // Shuffle and return 10 random questions
  const shuffled = [...allQuestions].sort(() => Math.random() - 0.5)
  const selectedQuestions = shuffled.slice(0, 10)

  return selectedQuestions.map((question) =>
    toQuestionResponse(question as unknown as QuestionDocument),
  )
})
