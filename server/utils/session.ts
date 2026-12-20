import { getServerSession } from '#auth'
import mongoose from 'mongoose'
import type { H3Event } from 'h3'

/** Id of the signed-in user, responding 401 without a session. */
export const requireSessionUserId = async (event: H3Event): Promise<mongoose.Types.ObjectId> => {
  const session = await getServerSession(event)

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  return new mongoose.Types.ObjectId((session.user as { id: string }).id)
}
