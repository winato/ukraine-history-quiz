import type mongoose from 'mongoose'
import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { connectToDatabase } from '~~/server/utils/db'
import { requireSessionUserId } from '~~/server/utils/session'
import { finalizeExpiredAttempts } from '~~/server/utils/test-attempts'

export interface AttemptRequestContext {
  readonly userId: mongoose.Types.ObjectId
  /** One timestamp for the whole request, so finalization and the handler agree on the deadline. */
  readonly now: Date
}

type AttemptRequestHandler<Response> = (event: H3Event, context: AttemptRequestContext) => Promise<Response>

/**
 * Event handler for `/api/tests/*`: responds 401 without a session, connects to the database and grades
 * the user's expired attempts before `handler` runs. Lazy finalization replaces a scheduled job, so an
 * attempt abandoned at 0:00 (closed tab, lost network) is graded before anyone can see or change it.
 */
export const defineAttemptHandler = <Response>(
  handler: AttemptRequestHandler<Response>,
): EventHandler<EventHandlerRequest, Promise<Response>> =>
  defineEventHandler(async (event: H3Event): Promise<Response> => {
    const userId = await requireSessionUserId(event)
    const now = new Date()

    await connectToDatabase()
    await finalizeExpiredAttempts(userId, now)

    return handler(event, { userId, now })
  })
