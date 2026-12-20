import { getServerSession } from '#auth'
import mongoose from 'mongoose'
import { connectToDatabase } from '~~/server/utils/db'
import { TestAttempt } from '~~/server/models/TestAttempt'

export default defineEventHandler(async (event): Promise<null> => {
  const session = await getServerSession(event)

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const attemptId = getRouterParam(event, 'id')

  if (!attemptId || !mongoose.Types.ObjectId.isValid(attemptId)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid attempt ID' })
  }

  await connectToDatabase()

  const userId = (session.user as { id: string }).id

  // Filtering by userId as well as _id means another user's attempt is reported as 404,
  // so the endpoint never reveals whether a foreign attempt ID exists
  const { deletedCount } = await TestAttempt.deleteOne({
    _id: attemptId,
    userId: new mongoose.Types.ObjectId(userId),
  })

  if (deletedCount === 0) {
    throw createError({ statusCode: 404, statusMessage: 'Test attempt not found' })
  }

  setResponseStatus(event, 204)
  return null
})
