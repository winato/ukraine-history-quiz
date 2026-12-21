import { beforeEach, describe, expect, it } from 'vitest'
import { guestSessionSchema } from '#shared/contract/guest'
import {
  FAKE_EVENT,
  GUEST_ID,
  NOW,
  resetHandlerSpec,
  signInAsUser,
  signOut,
  withGuestCookie,
} from '~~/tests/unit/server/handler-harness'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'

const { default: createGuestSessionHandler } = await import('./session.post')
const { guestSessionRateLimiter } = await import('~~/server/utils/rate-limit')

const SEVEN_DAYS_MILLISECONDS = 7 * 24 * 60 * 60 * 1000

describe('POST /api/guest/session', () => {
  beforeEach(() => {
    resetHandlerSpec()
    guestSessionRateLimiter.reset()
    signOut()
    nitroGlobals.getRequestIP.mockReturnValue('203.0.113.1')
  })

  it('seals a new guest identity in the cookie and returns only its expiry, 7 days out', async () => {
    const guestSession = await createGuestSessionHandler(FAKE_EVENT)

    expect(guestSessionSchema.strict().safeParse(guestSession).error?.issues).toBeUndefined()
    expect(guestSession.expiresAt).toBe(new Date(NOW.getTime() + SEVEN_DAYS_MILLISECONDS).toISOString())
    expect(nitroGlobals.guestSessionUpdate).toHaveBeenCalledWith({
      guestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      expiresAt: guestSession.expiresAt,
    })
    expect(nitroGlobals.useSession).toHaveBeenCalledWith(
      FAKE_EVENT,
      expect.objectContaining({ name: 'uhq-guest', sessionHeader: false, cookie: expect.objectContaining({ httpOnly: true }) }),
    )
  })

  it('reuses a valid cookie: same expiry, no new identity, no rate limit consumed', async () => {
    const existingExpiry = '2026-03-05T00:00:00.000Z'
    withGuestCookie(GUEST_ID, new Date(existingExpiry))

    const guestSessions = await Promise.all(
      Array.from({ length: 11 }, () => createGuestSessionHandler(FAKE_EVENT)),
    )

    expect(guestSessions.every((guestSession) => guestSession.expiresAt === existingExpiry)).toBe(true)
    expect(nitroGlobals.guestSessionUpdate).not.toHaveBeenCalled()
  })

  it('replaces an invalid cookie with a new identity', async () => {
    nitroGlobals.getCookie.mockReturnValue('forged')
    nitroGlobals.unsealSession.mockRejectedValue(new Error('bad seal'))

    await createGuestSessionHandler(FAKE_EVENT)

    expect(nitroGlobals.guestSessionUpdate).toHaveBeenCalledOnce()
  })

  it('answers 409 to a signed-in user and creates nothing', async () => {
    signInAsUser()

    await expect(createGuestSessionHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 409 })
    expect(nitroGlobals.guestSessionUpdate).not.toHaveBeenCalled()
  })

  it('answers 429 after 10 new sessions from one IP within the hour', async () => {
    await Promise.all(Array.from({ length: 10 }, () => createGuestSessionHandler(FAKE_EVENT)))

    await expect(createGuestSessionHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 429 })
    expect(nitroGlobals.guestSessionUpdate).toHaveBeenCalledTimes(10)
  })
})
