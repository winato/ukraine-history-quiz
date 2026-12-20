import { computed, onMounted, toValue } from 'vue'
import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { useRouter } from 'vue-router'
import { useCreateGuestSession, useStartTestAttempt } from '~/composables/useQuiz'
import { isApiError } from '~/utils/api-error'
import type { AttemptMode, TestAttemptSession } from '~/api/generated/model'

/** Where starting a quiz stands; the take page renders one view per kind. */
export type QuizStartState =
  | { readonly kind: 'loading' }
  /** A guest already used their one attempt. */
  | { readonly kind: 'guestLimit' }
  /** Too many guest sessions from this IP; `message` is the server's text, if any. */
  | { readonly kind: 'tooManyRequests'; readonly message: string | undefined }
  /** Mistakes mode, but there are no mistakes (stale link, second tab). */
  | { readonly kind: 'noMistakes' }
  /** An attempt in the other mode is in progress: the user picks between it and a new one. */
  | { readonly kind: 'conflict' }
  | { readonly kind: 'error' }
  | { readonly kind: 'ready'; readonly session: TestAttemptSession }

export interface QuizStartOptions {
  readonly requestedMode: AttemptMode
  readonly isGuest: MaybeRefOrGetter<boolean>
}

export interface QuizStart {
  readonly startState: ComputedRef<QuizStartState>
  readonly attemptSession: ComputedRef<TestAttemptSession | undefined>
  readonly isStartPending: Readonly<Ref<boolean>>
  /** Resumes whatever attempt is active, in whichever mode. */
  readonly continueActiveAttempt: () => void
  /** Ends the active attempt (graded like a submit) and starts the requested one. */
  readonly finishActiveAndStart: () => void
}

/**
 * Starts (or resumes) the quiz attempt for `/quiz/take` on mount, after making sure a guest has a guest
 * session, and folds every way that can go wrong into one `startState`.
 */
export const useQuizStart = ({ requestedMode, isGuest }: QuizStartOptions): QuizStart => {
  const router = useRouter()
  const {
    mutate: startTestAttempt,
    data: startedSession,
    isError: hasStartFailed,
    error: startError,
    isPending: isStartPending,
  } = useStartTestAttempt()
  const {
    mutateAsync: createGuestSession,
    isError: hasGuestSessionFailed,
    error: guestSessionError,
  } = useCreateGuestSession()

  // The guest cookie is httpOnly, so the client can't tell if it has one: the session call reuses a valid
  // cookie. "Already signed in" means a user session appeared meanwhile, which is fine to start with
  const ensureGuestSession = async (): Promise<boolean> => {
    try {
      await createGuestSession()
      return true
    } catch (sessionError: unknown) {
      return isApiError(sessionError, 'ALREADY_SIGNED_IN')
    }
  }

  // Started on the client only: the server creates (or resumes) the attempt, so SSR must not trigger it
  onMounted(async (): Promise<void> => {
    if (toValue(isGuest) && !(await ensureGuestSession())) return
    startTestAttempt({ data: { mode: requestedMode } })
  })

  const startState = computed((): QuizStartState => {
    if (hasStartFailed.value && isApiError(startError.value, 'GUEST_LIMIT_REACHED')) return { kind: 'guestLimit' }
    if (hasGuestSessionFailed.value && isApiError(guestSessionError.value, 'TOO_MANY_REQUESTS')) {
      return { kind: 'tooManyRequests', message: guestSessionError.value?.data?.message }
    }
    if (hasStartFailed.value && isApiError(startError.value, 'NO_MISTAKES')) return { kind: 'noMistakes' }
    if (hasStartFailed.value && isApiError(startError.value, 'ACTIVE_ATTEMPT_CONFLICT')) return { kind: 'conflict' }
    if (hasStartFailed.value || hasGuestSessionFailed.value) return { kind: 'error' }
    return startedSession.value ? { kind: 'ready', session: startedSession.value } : { kind: 'loading' }
  })

  const continueActiveAttempt = (): void => {
    // Without a mode the server resumes whatever is active
    startTestAttempt(
      { data: {} },
      {
        onSuccess: async (session: TestAttemptSession): Promise<void> => {
          // So a reload resumes it instead of asking again
          await router.replace({ query: session.mode === 'mistakes' ? { mode: 'mistakes' } : {} })
        },
      },
    )
  }

  const finishActiveAndStart = (): void => {
    startTestAttempt({ data: { mode: requestedMode, finishActiveAttempt: true } })
  }

  return {
    startState,
    attemptSession: computed((): TestAttemptSession | undefined =>
      startState.value.kind === 'ready' ? startState.value.session : undefined,
    ),
    isStartPending,
    continueActiveAttempt,
    finishActiveAndStart,
  }
}
