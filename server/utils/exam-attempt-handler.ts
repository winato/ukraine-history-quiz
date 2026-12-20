import type mongoose from 'mongoose'
import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { resolveAttemptOwner } from '~~/server/utils/attempt-owner'
import { finalizeExpiredExamAttempts } from '~~/server/utils/exam-attempts'
import { unauthorized } from '~~/server/utils/session'

export interface ExamAttemptRequestContext {
  readonly userId: mongoose.Types.ObjectId
  /** One timestamp for the whole request, so finalization and the handler agree on the deadline. */
  readonly now: Date
}

type ExamAttemptRequestHandler<Response> = (event: H3Event, context: ExamAttemptRequestContext) => Promise<Response>

/**
 * Event handler for `/api/exams/*` and `/api/exam-attempts/*`, users only: resolves the user like
 * `defineAttemptHandler` (401 for a guest), connects to the database and grades the user's expired exam
 * attempts before `handler` runs, so an attempt abandoned at 0:00 is graded before anyone can see or change it.
 */
export const defineExamAttemptHandler = <Response>(
  handler: ExamAttemptRequestHandler<Response>,
): EventHandler<EventHandlerRequest, Promise<Response>> =>
  defineEventHandler(async (event: H3Event): Promise<Response> => {
    const owner = await resolveAttemptOwner(event, { allowGuest: false })
    // Unreachable: without `allowGuest` the owner is always a user; this narrows the type
    if (owner.kind !== 'user') throw unauthorized()
    const now = new Date()

    await finalizeExpiredExamAttempts(owner.userId, now)

    return handler(event, { userId: owner.userId, now })
  })
