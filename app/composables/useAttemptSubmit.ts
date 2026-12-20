import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { useSubmitTest } from '~/composables/useQuiz'
import type { AttemptAnswer, SubmitTestResult, TestAttemptSession } from '~/api/generated/model'

export interface AttemptSubmitOptions {
  readonly attemptSession: Ref<TestAttemptSession | undefined>
  readonly collectAnswers: () => Array<AttemptAnswer>
  readonly onSubmitted: (submitResult: SubmitTestResult) => Promise<void>
}

export interface AttemptSubmit {
  readonly isSubmitInProgress: ComputedRef<boolean>
  readonly hasSubmitted: Ref<boolean>
  readonly hasSubmitFailed: Ref<boolean>
  readonly submitAttempt: () => Promise<void>
}

/**
 * One submit path for the manual submit, the auto-submit at 0:00 and retries. After the deadline the
 * server still answers with the graded result (`finishReason: 'timeout'`), so success always calls
 * `onSubmitted`.
 */
export const useAttemptSubmit = ({ attemptSession, collectAnswers, onSubmitted }: AttemptSubmitOptions): AttemptSubmit => {
  const { mutateAsync: submitTest, isPending: isSubmitting } = useSubmitTest()

  // Set synchronously when a submit starts, unlike the mutation's `isPending`, so a manual submit and the
  // auto-submit at 0:00 in the same tick can't both go out
  const isSubmitRequestPending = ref(false)
  const hasSubmitted = ref(false)
  const hasSubmitFailed = ref(false)

  const isSubmitInProgress = computed((): boolean => isSubmitting.value || isSubmitRequestPending.value)

  const submitAttempt = async (): Promise<void> => {
    if (!attemptSession.value || isSubmitInProgress.value || hasSubmitted.value) return

    isSubmitRequestPending.value = true
    hasSubmitFailed.value = false
    try {
      const submitResult = await submitTest({
        id: attemptSession.value.id,
        data: { answers: collectAnswers() },
      })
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
