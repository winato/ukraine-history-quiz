import mongoose from 'mongoose'
import { Question } from '../models/Question'

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/ukraine-quiz'

const listQuestions = async (): Promise<void> => {
  await mongoose.connect(MONGODB_URI)
  const questions = await Question.find({}, 'text category difficulty').lean()
  questions.forEach((question, questionIndex) => {
    console.log(`${questionIndex + 1}. [${question.category}] [${question.difficulty}] ${question.text.slice(0, 90)}...`)
  })
  console.log(`\nTotal: ${questions.length} questions`)
  await mongoose.disconnect()
}

try {
  await listQuestions()
} catch (listError: unknown) {
  console.error(listError)
  process.exit(1)
}
