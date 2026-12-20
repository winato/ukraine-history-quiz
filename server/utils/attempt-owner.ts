import type mongoose from 'mongoose'
import type { H3Event } from 'h3'
import { connectToDatabase } from '~~/server/utils/db'
import { isDuplicateKeyError } from '~~/server/utils/db-errors'
import { clearGuestSession, getGuestId } from '~~/server/utils/guest-session'
import { getSessionUserId, unauthorized } from '~~/server/utils/session'
import { TestAttempt } from '~~/server/models/TestAttempt'

export interface UserAttemptOwner {
  readonly kind: 'user'
  readonly userId: mongoose.Types.ObjectId
}

export interface GuestAttemptOwner {
  readonly kind: 'guest'
  readonly guestId: string
}

/** Who an attempt belongs to: a signed-in user or a guest (cookie from `POST /api/guest/session`). */
export type AttemptOwner = UserAttemptOwner | GuestAttemptOwner

export type AttemptOwnerFilter = { readonly userId: mongoose.Types.ObjectId } | { readonly guestId: string }

export interface ResolveAttemptOwnerOptions {
  readonly allowGuest: boolean
}

/** Query fields that scope attempts to their owner; spread it into every attempt filter. */
export const ownerFilter = (owner: AttemptOwner): AttemptOwnerFilter =>
  owner.kind === 'user' ? { userId: owner.userId } : { guestId: owner.guestId }

/**
 * Moves the guest's attempts to the user. Idempotent. If both have an active attempt, the unique
 * active-attempt index rejects moving the guest's one: it stays behind and expires with the guest data.
 */
export const claimGuestAttempts = async (guestId: string, userId: mongoose.Types.ObjectId): Promise<void> => {
  const claimUpdate = { $set: { userId }, $unset: { guestId: 1 } }

  try {
    await TestAttempt.updateMany({ guestId }, claimUpdate)
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error
    // `updateMany` stops at the duplicate: claim whatever completed attempts it didn't reach
    await TestAttempt.updateMany({ guestId, status: { $ne: 'in_progress' } }, claimUpdate)
  }
}

/** Claims the request's guest attempts (if it has a guest cookie) for `userId` and clears the cookie. */
export const claimGuestSession = async (event: H3Event, userId: mongoose.Types.ObjectId): Promise<void> => {
  const guestId = await getGuestId(event)
  if (guestId === null) return

  await claimGuestAttempts(guestId, userId)
  clearGuestSession(event)
}

/**
 * The request's attempt owner: the user session wins over a guest cookie, and when both are present the
 * guest's attempts are claimed for the user and the cookie cleared (this covers sign-in, which next-auth
 * handles without us). Responds 401 without an identity, or with only a guest cookie when `allowGuest` is
 * off. Connects to the database (before any claim), so callers need not.
 */
export const resolveAttemptOwner = async (
  event: H3Event,
  { allowGuest }: ResolveAttemptOwnerOptions,
): Promise<AttemptOwner> => {
  const userId = await getSessionUserId(event)
  const guestId = await getGuestId(event)

  if (userId === null) {
    if (guestId === null || !allowGuest) throw unauthorized()
    await connectToDatabase()
    return { kind: 'guest', guestId }
  }

  await connectToDatabase()

  if (guestId !== null) {
    await claimGuestAttempts(guestId, userId)
    clearGuestSession(event)
  }

  return { kind: 'user', userId }
}
