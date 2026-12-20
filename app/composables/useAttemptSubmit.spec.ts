import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import type { TestAttemptSession } from '~/api/generated/model'
import { useAttemptSubmit } from './useAttemptSubmit'

const mockSubmitTest = vi.fn()
const isSubmitting = ref(false)

vi.mock('~/composables/useQuiz', () => ({
  useSubmitTest: () => ({ mutateAsync: mockSubmitTest, isPending: isSubmitting }),
}))

const ATTEMPT_SESSION: TestAttemptSession = {
  id: 'attempt-1',
  questions: [],
  savedAnswers: [],
  mode: 'random',
  startedAt: '2026-03-01T10:00:00.000Z',
  expiresAt: '2026-03-01T10:10:00.000Z',
  serverNow: '2026-03-01T10:00:00.000Z',
}

const ANSWERS = [{ questionId: 'q1', selectedOptionIndex: 2 }]

const setup = ({ hasSession = true }: { readonly hasSession?: boolean } = {}) => {
  const onSubmitted = vi.fn().mockResolvedValue(undefined)
  const attemptSubmit = useAttemptSubmit({
    attemptSession: ref<TestAttemptSession | undefined>(hasSession ? ATTEMPT_SESSION : undefined),
    collectAnswers: () => ANSWERS,
    onSubmitted,
  })
  return { ...attemptSubmit, onSubmitted }
}

describe('useAttemptSubmit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isSubmitting.value = false
    mockSubmitTest.mockResolvedValue({ id: 'attempt-1' })
  })

  it('submits the collected answers and hands the result to onSubmitted', async () => {
    const { submitAttempt, onSubmitted, hasSubmitted } = setup()
    await submitAttempt()

    expect(mockSubmitTest).toHaveBeenCalledWith({ id: 'attempt-1', data: { answers: ANSWERS } })
    expect(onSubmitted).toHaveBeenCalledWith({ id: 'attempt-1' })
    expect(hasSubmitted.value).toBe(true)
  })

  it('does nothing without a session', async () => {
    const { submitAttempt } = setup({ hasSession: false })
    await submitAttempt()
    expect(mockSubmitTest).not.toHaveBeenCalled()
  })

  it('sends a single request when two submits start in the same tick', async () => {
    const { submitAttempt } = setup()
    await Promise.all([submitAttempt(), submitAttempt()])
    expect(mockSubmitTest).toHaveBeenCalledOnce()
  })

  it('does not submit again after a success', async () => {
    const { submitAttempt } = setup()
    await submitAttempt()
    await submitAttempt()
    expect(mockSubmitTest).toHaveBeenCalledOnce()
  })

  it('flags a failed submit and allows a retry', async () => {
    mockSubmitTest.mockRejectedValueOnce(new Error('Network error'))
    const { submitAttempt, hasSubmitFailed, hasSubmitted, isSubmitInProgress } = setup()

    await submitAttempt()
    expect(hasSubmitFailed.value).toBe(true)
    expect(hasSubmitted.value).toBe(false)
    expect(isSubmitInProgress.value).toBe(false)

    await submitAttempt()
    expect(hasSubmitFailed.value).toBe(false)
    expect(hasSubmitted.value).toBe(true)
  })

  it('rethrows an onSubmitted failure instead of reporting a submit error', async () => {
    const { submitAttempt, onSubmitted, hasSubmitFailed } = setup()
    onSubmitted.mockRejectedValueOnce(new Error('Navigation failed'))

    await expect(submitAttempt()).rejects.toThrow('Navigation failed')
    expect(hasSubmitFailed.value).toBe(false)
  })
})
