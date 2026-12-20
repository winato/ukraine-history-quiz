import type { GuestSession } from '#shared/contract/guest'
import { apiError } from '~~/server/utils/api-errors'
import { createGuestIdentity, getGuestIdentity } from '~~/server/utils/guest-session'
import { assertGuestSessionRateLimit } from '~~/server/utils/rate-limit'
import { getSessionUserId } from '~~/server/utils/session'

// No database access: the guest id lives only in the sealed cookie until the guest starts an attempt
export default defineEventHandler(async (event): Promise<GuestSession> => {
  if (await getSessionUserId(event)) throw apiError('ALREADY_SIGNED_IN')

  // Reusing the cookie keeps the guest's attempt reachable and doesn't count against the rate limit
  const existingGuest = await getGuestIdentity(event)
  if (existingGuest) return { expiresAt: existingGuest.expiresAt }

  assertGuestSessionRateLimit(event)

  const { expiresAt } = await createGuestIdentity(event)
  return { expiresAt }
})
