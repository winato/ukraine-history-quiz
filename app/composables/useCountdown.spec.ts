import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import type { EffectScope } from 'vue'
import { useCountdown, type Countdown } from './useCountdown'

const TEN_MINUTES_MILLISECONDS = 600_000

interface ScopedCountdown {
  readonly countdown: Countdown
  readonly scope: EffectScope
}

const createCountdown = (): ScopedCountdown => {
  const scope = effectScope()
  const countdown = scope.run(useCountdown)
  if (!countdown) throw new Error('useCountdown did not run')
  return { countdown, scope }
}

// A background tab throttles intervals: the clock moves on while no tick fires
const jumpClockWithoutTicks = (milliseconds: number): void => {
  vi.setSystemTime(Date.now() + milliseconds)
}

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-01T10:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('is idle until started', () => {
    const { countdown } = createCountdown()
    expect(countdown.remainingSeconds.value).toBeNull()
    expect(countdown.isExpired.value).toBe(false)
  })

  it('counts down from 600 seconds', () => {
    const { countdown } = createCountdown()
    countdown.start(TEN_MINUTES_MILLISECONDS)
    expect(countdown.remainingSeconds.value).toBe(600)

    vi.advanceTimersByTime(1_000)
    expect(countdown.remainingSeconds.value).toBe(599)

    vi.advanceTimersByTime(59_000)
    expect(countdown.remainingSeconds.value).toBe(540)
  })

  it('rounds a partial second up, so 0 means the deadline has passed', () => {
    const { countdown } = createCountdown()
    countdown.start(1_500)
    expect(countdown.remainingSeconds.value).toBe(2)

    vi.advanceTimersByTime(1_250)
    expect(countdown.remainingSeconds.value).toBe(1)
    expect(countdown.isExpired.value).toBe(false)
  })

  it('is correct as soon as a background tab becomes visible again', () => {
    const { countdown } = createCountdown()
    countdown.start(TEN_MINUTES_MILLISECONDS)

    jumpClockWithoutTicks(250_000)
    document.dispatchEvent(new Event('visibilitychange'))

    expect(countdown.remainingSeconds.value).toBe(350)
  })

  it('does not drift when ticks run late', () => {
    const { countdown } = createCountdown()
    countdown.start(TEN_MINUTES_MILLISECONDS)

    jumpClockWithoutTicks(30_000)
    vi.advanceTimersByTime(250)

    expect(countdown.remainingSeconds.value).toBe(570)
  })

  it('expires at 0 and stops ticking', () => {
    const { countdown } = createCountdown()
    countdown.start(TEN_MINUTES_MILLISECONDS)

    vi.advanceTimersByTime(TEN_MINUTES_MILLISECONDS)

    expect(countdown.remainingSeconds.value).toBe(0)
    expect(countdown.isExpired.value).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('expires right away for a deadline already passed', () => {
    const { countdown } = createCountdown()
    countdown.start(-2_000)

    expect(countdown.isExpired.value).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('freezes and clears its interval on stop()', () => {
    const { countdown } = createCountdown()
    countdown.start(TEN_MINUTES_MILLISECONDS)
    vi.advanceTimersByTime(5_000)

    countdown.stop()
    vi.advanceTimersByTime(10_000)
    document.dispatchEvent(new Event('visibilitychange'))

    expect(vi.getTimerCount()).toBe(0)
    expect(countdown.remainingSeconds.value).toBe(595)
  })

  it('clears its interval when its scope is disposed', () => {
    const { countdown, scope } = createCountdown()
    countdown.start(TEN_MINUTES_MILLISECONDS)

    scope.stop()
    vi.advanceTimersByTime(10_000)

    expect(vi.getTimerCount()).toBe(0)
    expect(countdown.remainingSeconds.value).toBe(600)
  })
})
