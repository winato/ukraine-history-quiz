import type { GuestSession } from '#shared/contract/guest'
import { createGuestIdentity, getGuestIdentity } from '~~/server/utils/guest-session'
import { assertGuestSessionRateLimit } from '~~/server/utils/rate-limit'
import { getSessionUserId } from '~~/server/utils/session'

// No database access: the guest id lives only in the sealed cookie until the guest starts an attempt
export default defineEventHandler(async (event): Promise<GuestSession> => {
  if (await getSessionUserId(event)) {
    throw createError({ statusCode: 409, statusMessage: 'Already signed in' })
  }

  // Reusing the cookie keeps the guest's attempt reachable and doesn't count against the rate limit
  const existingGuest = await getGuestIdentity(event)
  if (existingGuest) return { expiresAt: existingGuest.expiresAt }

  assertGuestSessionRateLimit(event)

  const { expiresAt } = await createGuestIdentity(event)
  return { expiresAt }
})
