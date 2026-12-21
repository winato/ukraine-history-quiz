import { computed, onScopeDispose, readonly, ref, shallowRef } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { MILLISECONDS_PER_SECOND } from '#shared/time'

// Several ticks per second, so the display flips close to each real second boundary
const TICK_INTERVAL_MILLISECONDS = 250

export interface Countdown {
  /** Whole seconds left, rounded up (10:00 at the start, 0 only at the deadline); `null` before `start`. */
  readonly remainingSeconds: Readonly<Ref<number | null>>
  readonly isExpired: ComputedRef<boolean>
  /** Starts (or restarts) the countdown to `durationMilliseconds` from now. */
  readonly start: (durationMilliseconds: number) => void
  /** Freezes the countdown at its current value. */
  readonly stop: () => void
}

const toRemainingSeconds = (deadline: number): number =>
  Math.max(0, Math.ceil((deadline - Date.now()) / MILLISECONDS_PER_SECOND))

/**
 * Counts down to an absolute deadline instead of decrementing a counter: intervals drift and are throttled
 * in background tabs, so every tick (and the tab becoming visible) recomputes the time from `Date.now()`.
 * `Date.now()` rather than `performance.now()`, because it keeps counting while the device sleeps.
 */
export const useCountdown = (): Countdown => {
  const remainingSeconds = ref<number | null>(null)
  const deadline = shallowRef<number | null>(null)
  const tickIntervalId = shallowRef<ReturnType<typeof setInterval> | null>(null)

  const stop = (): void => {
    if (tickIntervalId.value !== null) clearInterval(tickIntervalId.value)
    tickIntervalId.value = null
    document.removeEventListener('visibilitychange', tick)
  }

  const tick = (): void => {
    if (deadline.value === null) return
    remainingSeconds.value = toRemainingSeconds(deadline.value)
    if (remainingSeconds.value === 0) stop()
  }

  const start = (durationMilliseconds: number): void => {
    stop()
    deadline.value = Date.now() + durationMilliseconds
    tick()
    if (remainingSeconds.value === 0) return
    tickIntervalId.value = setInterval(tick, TICK_INTERVAL_MILLISECONDS)
    document.addEventListener('visibilitychange', tick)
  }

  onScopeDispose(stop)

  return {
    remainingSeconds: readonly(remainingSeconds),
    isExpired: computed((): boolean => remainingSeconds.value === 0),
    start,
    stop,
  }
}
