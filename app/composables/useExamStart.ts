import { computed, onMounted } from 'vue'
import type { ComputedRef } from 'vue'
import { useRouter } from 'vue-router'
import { useExamVariants, useStartExamAttempt } from '~/composables/useExam'
import { isApiError } from '~/utils/api-error'
import type { ExamAttemptSession } from '~/api/generated/model'

/** Where starting an exam stands; the take page renders one view per kind. */
export type ExamStartState =
  | { readonly kind: 'loading' }
  /** No variant in the URL, or one that doesn't exist. */
  | { readonly kind: 'unknownVariant' }
  /** Another variant is in progress: the user picks between it and the requested one. */
  | { readonly kind: 'conflict' }
  | { readonly kind: 'error' }
  | { readonly kind: 'ready'; readonly session: ExamAttemptSession }

export interface ExamStart {
  readonly startState: ComputedRef<ExamStartState>
  readonly attemptSession: ComputedRef<ExamAttemptSession | undefined>
  /** The conflict can't be resolved yet: a start is in flight, or the active variant is still being looked up. */
  readonly isChoiceDisabled: ComputedRef<boolean>
  /** Resumes the active attempt, on its own variant. */
  readonly continueActiveAttempt: () => Promise<void>
  /** Ends the active attempt (graded like a submit) and starts the requested variant. */
  readonly finishActiveAndStart: () => void
}

/** Starts (or resumes) the exam attempt for `/exam/take` on mount; the exam counterpart of `useQuizStart`. */
export const useExamStart = (variantSlug: string | undefined): ExamStart => {
  const router = useRouter()
  const {
    mutate: startExamAttempt,
    data: startedSession,
    isError: hasStartFailed,
    error: startError,
    isPending: isStartPending,
  } = useStartExamAttempt()

  // Started on the client only: the server creates (or resumes) the attempt, so SSR must not trigger it
  onMounted((): void => {
    if (variantSlug) startExamAttempt({ slug: variantSlug, data: {} })
  })

  const startState = computed((): ExamStartState => {
    if (!variantSlug) return { kind: 'unknownVariant' }
    if (hasStartFailed.value && isApiError(startError.value, 'EXAM_VARIANT_NOT_FOUND')) return { kind: 'unknownVariant' }
    if (hasStartFailed.value && isApiError(startError.value, 'ACTIVE_ATTEMPT_CONFLICT')) return { kind: 'conflict' }
    if (hasStartFailed.value) return { kind: 'error' }
    return startedSession.value ? { kind: 'ready', session: startedSession.value } : { kind: 'loading' }
  })

  // Only needed to find the variant of the unfinished attempt when the user wants to go back to it
  const { data: examVariants } = useExamVariants(() => startState.value.kind === 'conflict')

  const activeVariantSlug = computed(
    (): string | undefined => examVariants.value?.find((variant) => variant.activeAttemptId !== undefined)?.slug,
  )

  const continueActiveAttempt = async (): Promise<void> => {
    if (!activeVariantSlug.value) return
    startExamAttempt({ slug: activeVariantSlug.value, data: {} })
    // So a reload resumes it instead of asking again
    await router.replace({ query: { variant: activeVariantSlug.value } })
  }

  const finishActiveAndStart = (): void => {
    if (variantSlug) startExamAttempt({ slug: variantSlug, data: { finishActiveAttempt: true } })
  }

  return {
    startState,
    attemptSession: computed((): ExamAttemptSession | undefined =>
      startState.value.kind === 'ready' ? startState.value.session : undefined,
    ),
    isChoiceDisabled: computed((): boolean => isStartPending.value || !activeVariantSlug.value),
    continueActiveAttempt,
    finishActiveAndStart,
  }
}
