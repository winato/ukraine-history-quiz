import mongoose from 'mongoose'
import { Question } from '../../server/models/Question'
import { E2E_MONGODB_URI } from './e2e.config'
import { FIXTURE_QUESTIONS } from './fixtures/questions'

const globalSetup = async (): Promise<void> => {
  await mongoose.connect(E2E_MONGODB_URI)

  try {
    // Dropping the whole e2e database resets users and attempts left by previous runs
    await mongoose.connection.dropDatabase()
    await Question.insertMany(FIXTURE_QUESTIONS)
  } finally {
    await mongoose.disconnect()
  }
}

export default globalSetup
