import type { EventHandler, EventHandlerRequest, H3Event } from 'h3'
import { resolveAttemptOwner, type AttemptOwner, type UserAttemptOwner } from '~~/server/utils/attempt-owner'

type OwnerFor<AllowGuest extends boolean> = AllowGuest extends true ? AttemptOwner : UserAttemptOwner

export interface AttemptRequestContext<Owner extends AttemptOwner = AttemptOwner> {
  readonly owner: Owner
  /** One timestamp for the whole request, so finalization and the handler agree on the deadline. */
  readonly now: Date
}

export interface AttemptHandlerOptions<AllowGuest extends boolean> {
  /** Grades the owner's expired attempts of this kind (quiz or exam) before the handler runs. */
  readonly finalize: (owner: OwnerFor<AllowGuest>, now: Date) => Promise<void>
  /** Lets a guest (cookie only) through; without it a guest gets 401 and the owner is always a user. */
  readonly allowGuest?: AllowGuest
}

type AttemptRequestHandler<Response, AllowGuest extends boolean> = (
  event: H3Event,
  context: AttemptRequestContext<OwnerFor<AllowGuest>>,
) => Promise<Response>

/**
 * Event handler for the quiz and exam attempt routes: resolves the attempt owner (401 without one, claims
 * guest attempts when a guest signs in), connects to the database and runs `finalize` before `handler`.
 * Lazy finalization replaces a scheduled job, so an attempt abandoned at 0:00 (closed tab, lost network) is
 * graded before anyone can see or change it.
 */
export const defineAttemptHandler = <Response, AllowGuest extends boolean = false>(
  handler: AttemptRequestHandler<Response, AllowGuest>,
  { finalize, allowGuest }: AttemptHandlerOptions<AllowGuest>,
): EventHandler<EventHandlerRequest, Promise<Response>> =>
  defineEventHandler(async (event: H3Event): Promise<Response> => {
    // Safe: `resolveAttemptOwner` returns a guest only when `allowGuest` is on, which is what `OwnerFor` encodes
    const owner = (await resolveAttemptOwner(event, { allowGuest: allowGuest === true })) as OwnerFor<AllowGuest>
    const now = new Date()

    await finalize(owner, now)

    return handler(event, { owner, now })
  })
