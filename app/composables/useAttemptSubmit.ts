import { computed, ref, toValue } from 'vue'
import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'

export interface AttemptSubmitOptions<SubmitResult> {
  /** The attempt to submit; `undefined` until it has started, which makes `submitAttempt` a no-op. */
  readonly attemptId: MaybeRefOrGetter<string | undefined>
  /** Sends the final answers (quiz or exam submit mutation) and resolves with the graded result. */
  readonly sendSubmit: (attemptId: string) => Promise<SubmitResult>
  /** The submit mutation's `isPending`. */
  readonly isSubmitting: Readonly<Ref<boolean>>
  readonly onSubmitted: (submitResult: SubmitResult) => Promise<void>
}

export interface AttemptSubmit {
  readonly isSubmitInProgress: ComputedRef<boolean>
  readonly hasSubmitted: Ref<boolean>
  readonly hasSubmitFailed: Ref<boolean>
  readonly submitAttempt: () => Promise<void>
}

/**
 * One submit path for the manual submit, the auto-submit at 0:00 and retries, shared by the quiz and the
 * exam. After the deadline the server still answers with the graded result (`finishReason: 'timeout'`), so
 * success always calls `onSubmitted`.
 */
export const useAttemptSubmit = <SubmitResult>({
  attemptId,
  sendSubmit,
  isSubmitting,
  onSubmitted,
}: AttemptSubmitOptions<SubmitResult>): AttemptSubmit => {
  // Set synchronously when a submit starts, unlike the mutation's `isPending`, so a manual submit and the
  // auto-submit at 0:00 in the same tick can't both go out
  const isSubmitRequestPending = ref(false)
  const hasSubmitted = ref(false)
  const hasSubmitFailed = ref(false)

  const isSubmitInProgress = computed((): boolean => isSubmitting.value || isSubmitRequestPending.value)

  const submitAttempt = async (): Promise<void> => {
    const currentAttemptId = toValue(attemptId)
    if (currentAttemptId === undefined || isSubmitInProgress.value || hasSubmitted.value) return

    isSubmitRequestPending.value = true
    hasSubmitFailed.value = false
    try {
      const submitResult = await sendSubmit(currentAttemptId)
      hasSubmitted.value = true
      await onSubmitted(submitResult)
    } catch (submitError: unknown) {
      // The answers stay on the page (and the saved ones on the server); the user retries from the error.
      // A failure in `onSubmitted` (e.g. navigation) after a successful submit is not a submit error
      if (hasSubmitted.value) throw submitError
      hasSubmitFailed.value = true
    } finally {
      isSubmitRequestPending.value = false
    }
  }

  return { isSubmitInProgress, hasSubmitted, hasSubmitFailed, submitAttempt }
}
