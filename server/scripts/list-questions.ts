import { Question } from '../models/Question'
import { runDbScript } from './script-db'

const listQuestions = async (): Promise<void> => {
  const questions = await Question.find({}, 'text category difficulty').lean()
  questions.forEach((question, questionIndex) => {
    console.log(`${questionIndex + 1}. [${question.category}] [${question.difficulty}] ${question.text.slice(0, 90)}...`)
  })
  console.log(`\nTotal: ${questions.length} questions`)
}

await runDbScript(listQuestions)
