import { createHash, randomUUID } from 'node:crypto'
import type { H3Event, SessionConfig } from 'h3'
import { MILLISECONDS_PER_SECOND } from '#shared/time'

export const GUEST_COOKIE_NAME = 'uhq-guest'
export const GUEST_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60

type GuestCookieOptions = Exclude<SessionConfig['cookie'], false | undefined>

const MIN_SESSION_PASSWORD_LENGTH = 32

interface GuestSessionData {
  guestId?: string
  expiresAt?: string
}

export interface GuestIdentity {
  readonly guestId: string
  /** ISO timestamp, when the cookie expires. */
  readonly expiresAt: string
}

// h3 refuses to seal with a password shorter than 32 characters, and the secret is empty in unit tests and
// may be short in dev. A sha256 hex digest is always 64 characters and still depends only on the secret,
// so every instance derives the same password and can unseal each other's cookies
const toSessionPassword = (secret: string): string =>
  secret.length >= MIN_SESSION_PASSWORD_LENGTH ? secret : createHash('sha256').update(secret).digest('hex')

const getGuestCookieOptions = (): GuestCookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
})

const getGuestSessionConfig = (): SessionConfig => ({
  name: GUEST_COOKIE_NAME,
  password: toSessionPassword(String(useRuntimeConfig().nextauthSecret ?? '')),
  maxAge: GUEST_SESSION_MAX_AGE_SECONDS,
  // Only the cookie identifies a guest: h3 would otherwise also accept an `x-uhq-guest-session` header
  sessionHeader: false,
  cookie: getGuestCookieOptions(),
})

const toGuestIdentity = (sessionData: Record<string, unknown>): GuestIdentity | null => {
  const { guestId, expiresAt } = sessionData
  return typeof guestId === 'string' && typeof expiresAt === 'string' ? { guestId, expiresAt } : null
}

/**
 * The guest identity from a valid `uhq-guest` cookie (sealed, so it can't be forged), or `null`.
 * Reads the cookie directly instead of through `useSession`: that one sets a fresh cookie on every
 * request without one, so every signed-in user and anonymous visitor would get a guest cookie.
 */
export const getGuestIdentity = async (event: H3Event): Promise<GuestIdentity | null> => {
  const sealedSession = getCookie(event, GUEST_COOKIE_NAME)
  if (!sealedSession) return null

  try {
    const { data } = await unsealSession(event, getGuestSessionConfig(), sealedSession)
    return toGuestIdentity(data ?? {})
  } catch {
    // Tampered, sealed with another secret or older than 7 days: the same as having no guest cookie
    return null
  }
}

export const getGuestId = async (event: H3Event): Promise<string | null> =>
  (await getGuestIdentity(event))?.guestId ?? null

/** Sets a new `uhq-guest` cookie with a random guest id, replacing an invalid one. */
export const createGuestIdentity = async (event: H3Event): Promise<GuestIdentity> => {
  const guestIdentity: GuestIdentity = {
    guestId: randomUUID(),
    expiresAt: new Date(Date.now() + GUEST_SESSION_MAX_AGE_SECONDS * MILLISECONDS_PER_SECOND).toISOString(),
  }
  const guestSession = await useSession<GuestSessionData>(event, getGuestSessionConfig())
  await guestSession.update(guestIdentity)
  return guestIdentity
}

export const clearGuestSession = (event: H3Event): void => {
  deleteCookie(event, GUEST_COOKIE_NAME, getGuestCookieOptions())
}
