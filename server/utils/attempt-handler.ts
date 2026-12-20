import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { resolveAttemptOwner, type AttemptOwner, type UserAttemptOwner } from '~~/server/utils/attempt-owner'
import { finalizeExpiredAttempts } from '~~/server/utils/test-attempts'

export interface AttemptRequestContext<Owner extends AttemptOwner = AttemptOwner> {
  readonly owner: Owner
  /** One timestamp for the whole request, so finalization and the handler agree on the deadline. */
  readonly now: Date
}

export interface AttemptHandlerOptions<AllowGuest extends boolean> {
  /** Lets a guest (cookie only) through; without it a guest gets 401 and the owner is always a user. */
  readonly allowGuest?: AllowGuest
}

type OwnerFor<AllowGuest extends boolean> = AllowGuest extends true ? AttemptOwner : UserAttemptOwner

type AttemptRequestHandler<Response, AllowGuest extends boolean> = (
  event: H3Event,
  context: AttemptRequestContext<OwnerFor<AllowGuest>>,
) => Promise<Response>

/**
 * Event handler for `/api/tests/*`: resolves the attempt owner (401 without one, claims guest attempts when
 * a guest signs in), connects to the database and grades the owner's expired attempts before `handler` runs.
 * Lazy finalization replaces a scheduled job, so an attempt abandoned at 0:00 (closed tab, lost network) is
 * graded before anyone can see or change it.
 */
export const defineAttemptHandler = <Response, AllowGuest extends boolean = false>(
  handler: AttemptRequestHandler<Response, AllowGuest>,
  options: AttemptHandlerOptions<AllowGuest> = {},
): EventHandler<EventHandlerRequest, Promise<Response>> =>
  defineEventHandler(async (event: H3Event): Promise<Response> => {
    const allowGuest = options.allowGuest === true
    // Safe: `resolveAttemptOwner` returns a guest only when `allowGuest` is on, which is what `OwnerFor` encodes
    const owner = (await resolveAttemptOwner(event, { allowGuest })) as OwnerFor<AllowGuest>
    const now = new Date()

    await finalizeExpiredAttempts(owner, now)

    return handler(event, { owner, now })
  })
