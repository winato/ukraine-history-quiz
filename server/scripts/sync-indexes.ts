import mongoose from 'mongoose'
// Relative imports: tsx doesn't resolve Nuxt aliases
import { ExamAttempt } from '../models/ExamAttempt'
import { Question } from '../models/Question'
import { TestAttempt } from '../models/TestAttempt'
import { User } from '../models/User'

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/ukraine-quiz'

interface IndexedModel {
  readonly modelName: string
  readonly syncIndexes: () => Promise<Array<string>>
}

const SYNCED_MODELS: ReadonlyArray<IndexedModel> = [Question, TestAttempt, ExamAttempt, User]

// Mongoose only creates missing indexes on startup; it never drops or changes existing ones. `syncIndexes`
// also drops indexes no longer in the schema, e.g. the old `userId_1` active-attempt index that guest
// attempts (no userId) would all collide on
const syncIndexes = async (): Promise<void> => {
  await mongoose.connect(MONGODB_URI)
  const droppedIndexesByModel = await Promise.all(
    SYNCED_MODELS.map(async (model) => ({ modelName: model.modelName, droppedIndexes: await model.syncIndexes() })),
  )
  droppedIndexesByModel.forEach(({ modelName, droppedIndexes }) => {
    console.log(`${modelName}: ${droppedIndexes.length > 0 ? `dropped ${droppedIndexes.join(', ')}` : 'up to date'}`)
  })
  await mongoose.disconnect()
}

try {
  await syncIndexes()
} catch (syncError: unknown) {
  console.error(syncError)
  process.exit(1)
}
