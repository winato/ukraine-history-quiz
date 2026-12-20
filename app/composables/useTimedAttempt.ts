import { computed, toValue, watch } from 'vue'
import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAttemptSubmit } from '~/composables/useAttemptSubmit'
import { useCountdown } from '~/composables/useCountdown'

/** What the lifecycle reads from a quiz or exam attempt session. */
export interface TimedAttemptSession<SavedAnswer> {
  readonly id: string
  readonly expiresAt: string
  readonly serverNow: string
  readonly savedAnswers: ReadonlyArray<SavedAnswer>
}

export interface TimedAttemptOptions<SavedAnswer, SubmitResult> {
  /** The started (or resumed) attempt; `undefined` until the start request answers. */
  readonly session: MaybeRefOrGetter<TimedAttemptSession<SavedAnswer> | undefined>
  /** Puts the answers saved on the server back on the page (a resumed attempt after a reload). */
  readonly restoreAnswers: (savedAnswers: ReadonlyArray<SavedAnswer>) => void
  /** Sends the final answers and resolves with the graded result. */
  readonly sendSubmit: (attemptId: string) => Promise<SubmitResult>
  /** The submit mutation's `isPending`. */
  readonly isSubmitting: Readonly<Ref<boolean>>
  /** Where the graded result is shown. */
  readonly toResultPath: (submitResult: SubmitResult) => string
}

export interface TimedAttempt {
  readonly remainingSeconds: Readonly<Ref<number | null>>
  readonly isExpired: Readonly<Ref<boolean>>
  /** Answers can't change: time is up, a submit is in flight or done. */
  readonly isLocked: ComputedRef<boolean>
  readonly isSubmitInProgress: ComputedRef<boolean>
  readonly hasSubmitFailed: Readonly<Ref<boolean>>
  readonly submitAttempt: () => Promise<void>
}

// `expiresAt - serverNow` cancels out the device's clock offset. Counted from receipt, the client reaches
// 0:00 one response latency after the server's deadline, never before it: the auto-submit then always lands
// in the grace period and is recorded as a timeout, instead of racing the deadline
export const toCountdownMilliseconds = (session: Pick<TimedAttemptSession<unknown>, 'expiresAt' | 'serverNow'>): number =>
  Date.parse(session.expiresAt) - Date.parse(session.serverNow)

/**
 * The timed part of a take page, shared by the quiz and the exam: restores a resumed attempt's answers, counts
 * down to its deadline, locks the page and auto-submits the snapshot at 0:00, and opens the result after a submit.
 */
export const useTimedAttempt = <SavedAnswer, SubmitResult>({
  session,
  restoreAnswers,
  sendSubmit,
  isSubmitting,
  toResultPath,
}: TimedAttemptOptions<SavedAnswer, SubmitResult>): TimedAttempt => {
  const router = useRouter()
  const { remainingSeconds, isExpired, start: startCountdown, stop: stopCountdown } = useCountdown()

  watch(
    () => toValue(session),
    (startedSession: TimedAttemptSession<SavedAnswer> | undefined): void => {
      if (!startedSession) return
      restoreAnswers(startedSession.savedAnswers)
      startCountdown(toCountdownMilliseconds(startedSession))
    },
    { immediate: true },
  )

  const { isSubmitInProgress, hasSubmitted, hasSubmitFailed, submitAttempt } = useAttemptSubmit({
    attemptId: () => toValue(session)?.id,
    sendSubmit,
    isSubmitting,
    onSubmitted: async (submitResult: SubmitResult): Promise<void> => {
      stopCountdown()
      await router.push(toResultPath(submitResult))
    },
  })

  const isLocked = computed((): boolean => isExpired.value || isSubmitInProgress.value || hasSubmitted.value)

  watch(isExpired, async (hasTimeRunOut: boolean): Promise<void> => {
    if (hasTimeRunOut) await submitAttempt()
  })

  return { remainingSeconds, isExpired, isLocked, isSubmitInProgress, hasSubmitFailed, submitAttempt }
}
