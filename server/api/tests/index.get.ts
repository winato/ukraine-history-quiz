import { getServerSession } from '#auth'
import { connectToDatabase } from '~~/server/utils/db'
import { TestAttempt, type TestAttemptDocument } from '~~/server/models/TestAttempt'

export interface TestAttemptSummary {
  id: string
  score: number
  totalQuestions: number
  percentage: number
  completedAt: string
}

const toTestAttemptSummary = (attempt: TestAttemptDocument): TestAttemptSummary => ({
  id: attempt._id.toString(),
  score: attempt.score,
  totalQuestions: attempt.totalQuestions,
  percentage: Math.round((attempt.score / attempt.totalQuestions) * 100),
  completedAt: attempt.completedAt.toISOString(),
})

export default defineEventHandler(async (event) => {
  const session = await getServerSession(event)

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  await connectToDatabase()

  const userId = (session.user as { id: string }).id

  const attempts = await TestAttempt.find({ userId })
    .sort({ completedAt: -1 })
    .lean()

  return attempts.map((attempt) =>
    toTestAttemptSummary(attempt as unknown as TestAttemptDocument),
  )
})
