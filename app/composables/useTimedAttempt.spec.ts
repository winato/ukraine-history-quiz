import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import type { EffectScope } from 'vue'
import { toCountdownMilliseconds, useTimedAttempt, type TimedAttempt, type TimedAttemptSession } from './useTimedAttempt'

const mockRouterPush = vi.fn()

vi.mock('vue-router', () => ({ useRouter: () => ({ push: mockRouterPush }) }))

interface SubmitResult {
  readonly id: string
}

// The device clock is deliberately off from the server's: only `expiresAt - serverNow` may matter
const DEVICE_NOW = new Date('2026-03-01T09:57:00.000Z')

const SESSION: TimedAttemptSession<string> = {
  id: 'attempt-1',
  expiresAt: '2026-03-01T10:01:00.000Z',
  serverNow: '2026-03-01T10:00:00.000Z',
  savedAnswers: ['saved-answer'],
}

const session = ref<TimedAttemptSession<string> | undefined>(undefined)
const isSubmitting = ref(false)
const mockRestoreAnswers = vi.fn()
const mockSendSubmit = vi.fn()

const scopes: Array<EffectScope> = []

const setup = (): TimedAttempt => {
  const scope = effectScope()
  scopes.push(scope)
  const timedAttempt = scope.run(() =>
    useTimedAttempt<string, SubmitResult>({
      session,
      restoreAnswers: mockRestoreAnswers,
      sendSubmit: mockSendSubmit,
      isSubmitting,
      toResultPath: (submitResult: SubmitResult): string => `/results/${submitResult.id}`,
    }),
  )
  if (!timedAttempt) throw new Error('useTimedAttempt did not run')
  return timedAttempt
}

describe('toCountdownMilliseconds', () => {
  it('is the time left by the server clock, whatever the device clock says', () => {
    expect(toCountdownMilliseconds(SESSION)).toBe(60_000)
  })
})

describe('useTimedAttempt', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(DEVICE_NOW)
    session.value = undefined
    isSubmitting.value = false
    mockSendSubmit.mockResolvedValue({ id: 'attempt-1' })
  })

  afterEach(() => {
    scopes.splice(0).forEach((scope) => scope.stop())
    vi.useRealTimers()
  })

  it('is idle until the session arrives, then restores its answers and counts down to its deadline', async () => {
    const { remainingSeconds, isLocked } = setup()
    expect(remainingSeconds.value).toBeNull()
    expect(mockRestoreAnswers).not.toHaveBeenCalled()

    session.value = SESSION
    await flushPromises()

    expect(mockRestoreAnswers).toHaveBeenCalledWith(['saved-answer'])
    expect(remainingSeconds.value).toBe(60)
    expect(isLocked.value).toBe(false)
  })

  it('locks and auto-submits at 0:00, then opens the result', async () => {
    session.value = SESSION
    const { isExpired, isLocked } = setup()

    await vi.advanceTimersByTimeAsync(60_000)
    await flushPromises()

    expect(isExpired.value).toBe(true)
    expect(isLocked.value).toBe(true)
    expect(mockSendSubmit).toHaveBeenCalledOnce()
    expect(mockSendSubmit).toHaveBeenCalledWith('attempt-1')
    expect(mockRouterPush).toHaveBeenCalledWith('/results/attempt-1')
  })

  it('submits manually, stays locked after success and opens the result', async () => {
    session.value = SESSION
    const { submitAttempt, isLocked } = setup()

    await submitAttempt()

    expect(isLocked.value).toBe(true)
    expect(mockRouterPush).toHaveBeenCalledWith('/results/attempt-1')
  })

  it('reports a failed submit and unlocks the page for a retry before the deadline', async () => {
    session.value = SESSION
    mockSendSubmit.mockRejectedValueOnce(new Error('offline'))
    const { submitAttempt, hasSubmitFailed, isLocked } = setup()

    await submitAttempt()

    expect(hasSubmitFailed.value).toBe(true)
    expect(isLocked.value).toBe(false)
    expect(mockRouterPush).not.toHaveBeenCalled()
  })
})
