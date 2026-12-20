import { getServerSession } from '#auth'
import mongoose from 'mongoose'
import type { H3Event } from 'h3'

/** Id of the signed-in user, or `null` without a session. */
export const getSessionUserId = async (event: H3Event): Promise<mongoose.Types.ObjectId | null> => {
  const session = await getServerSession(event)

  if (!session) return null

  return new mongoose.Types.ObjectId((session.user as { id: string }).id)
}

export const unauthorized = (): Error => createError({ statusCode: 401, statusMessage: 'Unauthorized' })

/** Id of the signed-in user, responding 401 without a session. */
export const requireSessionUserId = async (event: H3Event): Promise<mongoose.Types.ObjectId> => {
  const userId = await getSessionUserId(event)

  if (!userId) throw unauthorized()

  return userId
}
