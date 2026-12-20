import type { H3Event } from 'h3'

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000
export const GUEST_SESSIONS_PER_IP_PER_HOUR = 10

interface RateLimitWindow {
  readonly startedAt: number
  readonly count: number
}

export interface FixedWindowRateLimiterOptions {
  readonly limit: number
  readonly windowMilliseconds: number
}

export interface FixedWindowRateLimiter {
  /** Counts one hit for `key`; `false` once the key is over the limit in the current window. */
  readonly consume: (key: string, now: number) => boolean
  readonly reset: () => void
}

/**
 * Per-process fixed-window counter. Deliberately in memory (no Redis): it resets on restart and isn't shared
 * between instances, which is enough to slow down scripted guest-session creation on a single instance.
 */
export const createFixedWindowRateLimiter = ({
  limit,
  windowMilliseconds,
}: FixedWindowRateLimiterOptions): FixedWindowRateLimiter => {
  const windowsByKey = new Map<string, RateLimitWindow>()

  // Without pruning, every IP ever seen would stay in memory
  const pruneExpiredWindows = (now: number): void => {
    windowsByKey.forEach((window, key) => {
      if (now - window.startedAt >= windowMilliseconds) windowsByKey.delete(key)
    })
  }

  return {
    consume: (key: string, now: number): boolean => {
      pruneExpiredWindows(now)
      const currentWindow = windowsByKey.get(key) ?? { startedAt: now, count: 0 }
      if (currentWindow.count >= limit) return false
      windowsByKey.set(key, { ...currentWindow, count: currentWindow.count + 1 })
      return true
    },
    reset: (): void => windowsByKey.clear(),
  }
}

export const guestSessionRateLimiter = createFixedWindowRateLimiter({
  limit: GUEST_SESSIONS_PER_IP_PER_HOUR,
  windowMilliseconds: MILLISECONDS_PER_HOUR,
})

/** Counts a guest-session creation for the client IP, responding 429 over the hourly limit. */
export const assertGuestSessionRateLimit = (event: H3Event): void => {
  // Behind a proxy every request comes from the proxy's address; the client IP is in X-Forwarded-For
  const clientIp = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'

  if (!guestSessionRateLimiter.consume(clientIp, Date.now())) {
    throw createError({
      statusCode: 429,
      statusMessage: 'Too many guest sessions',
      message: 'Забагато спроб. Спробуйте пізніше або зареєструйтесь',
    })
  }
}
