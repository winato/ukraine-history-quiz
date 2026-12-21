import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FAKE_EVENT, NOW } from '~~/tests/unit/server/handler-harness'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import {
  GUEST_SESSIONS_PER_IP_PER_HOUR,
  assertGuestSessionRateLimit,
  createFixedWindowRateLimiter,
  guestSessionRateLimiter,
} from './rate-limit'

const HOUR_MILLISECONDS = 60 * 60 * 1000

describe('createFixedWindowRateLimiter', () => {
  const buildLimiter = () => createFixedWindowRateLimiter({ limit: 2, windowMilliseconds: 1000 })

  it('allows up to the limit, then refuses within the window', () => {
    const limiter = buildLimiter()

    expect([0, 100, 200].map((now) => limiter.consume('ip', now))).toEqual([true, true, false])
  })

  it('keeps counts per key', () => {
    const limiter = buildLimiter()
    limiter.consume('first', 0)
    limiter.consume('first', 0)

    expect(limiter.consume('first', 0)).toBe(false)
    expect(limiter.consume('second', 0)).toBe(true)
  })

  it('starts a new window once the old one has elapsed', () => {
    const limiter = buildLimiter()
    limiter.consume('ip', 0)
    limiter.consume('ip', 0)

    expect(limiter.consume('ip', 999)).toBe(false)
    expect(limiter.consume('ip', 1000)).toBe(true)
  })

  it('does not extend the window with refused hits', () => {
    const limiter = buildLimiter()
    limiter.consume('ip', 0)
    limiter.consume('ip', 0)
    limiter.consume('ip', 900)

    expect(limiter.consume('ip', 1000)).toBe(true)
  })

  it('forgets everything on reset', () => {
    const limiter = buildLimiter()
    limiter.consume('ip', 0)
    limiter.consume('ip', 0)

    limiter.reset()

    expect(limiter.consume('ip', 0)).toBe(true)
  })
})

describe('assertGuestSessionRateLimit', () => {
  beforeEach(() => {
    // The window starts at Date.now() of the first hit: on a running clock that can be later than the spec's own reading
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    guestSessionRateLimiter.reset()
    nitroGlobals.getRequestIP.mockReturnValue('203.0.113.1')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const consumeHits = (hitCount: number): void =>
    Array.from({ length: hitCount }).forEach(() => assertGuestSessionRateLimit(FAKE_EVENT))

  it('allows 10 per IP and answers 429 on the 11th', () => {
    expect(GUEST_SESSIONS_PER_IP_PER_HOUR).toBe(10)
    expect(() => consumeHits(10)).not.toThrow()

    expect(() => assertGuestSessionRateLimit(FAKE_EVENT)).toThrow(expect.objectContaining({ statusCode: 429 }))
  })

  it('reads the client IP from X-Forwarded-For', () => {
    assertGuestSessionRateLimit(FAKE_EVENT)

    expect(nitroGlobals.getRequestIP).toHaveBeenCalledWith(FAKE_EVENT, { xForwardedFor: true })
  })

  it('limits each IP separately', () => {
    consumeHits(10)
    nitroGlobals.getRequestIP.mockReturnValue('203.0.113.2')

    expect(() => assertGuestSessionRateLimit(FAKE_EVENT)).not.toThrow()
  })

  it('shares one bucket among requests without a known IP', () => {
    nitroGlobals.getRequestIP.mockReturnValue(undefined)
    consumeHits(10)

    expect(() => assertGuestSessionRateLimit(FAKE_EVENT)).toThrow(expect.objectContaining({ statusCode: 429 }))
  })

  it('allows requests again after an hour', () => {
    consumeHits(10)
    vi.setSystemTime(NOW.getTime() + HOUR_MILLISECONDS - 1)
    expect(() => assertGuestSessionRateLimit(FAKE_EVENT)).toThrow(expect.objectContaining({ statusCode: 429 }))

    vi.setSystemTime(NOW.getTime() + HOUR_MILLISECONDS)
    expect(() => assertGuestSessionRateLimit(FAKE_EVENT)).not.toThrow()
  })
})
