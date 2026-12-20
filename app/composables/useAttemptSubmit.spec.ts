import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { useAttemptSubmit } from './useAttemptSubmit'

const mockSubmitTest = vi.fn()
const isSubmitting = ref(false)

const setup = ({ hasSession = true }: { readonly hasSession?: boolean } = {}) => {
  const onSubmitted = vi.fn().mockResolvedValue(undefined)
  const attemptSubmit = useAttemptSubmit({
    attemptId: ref<string | undefined>(hasSession ? 'attempt-1' : undefined),
    sendSubmit: mockSubmitTest,
    isSubmitting,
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

  it('submits the attempt and hands the result to onSubmitted', async () => {
    const { submitAttempt, onSubmitted, hasSubmitted } = setup()
    await submitAttempt()

    expect(mockSubmitTest).toHaveBeenCalledWith('attempt-1')
    expect(onSubmitted).toHaveBeenCalledWith({ id: 'attempt-1' })
    expect(hasSubmitted.value).toBe(true)
  })

  it('does nothing before the attempt has started', async () => {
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
