import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import type { TestAttemptSession } from '~/api/generated/model'
import { buildApiError } from '~~/tests/unit/api-error'
import { useQuizStart, type QuizStart, type QuizStartOptions } from './useQuizStart'

const SESSION: TestAttemptSession = {
  id: 'attempt-1',
  questions: [],
  savedAnswers: [],
  mode: 'mistakes',
  startedAt: '2026-03-01T10:00:00.000Z',
  expiresAt: '2026-03-01T10:10:00.000Z',
  serverNow: '2026-03-01T10:00:00.000Z',
}

const startedSession = ref<TestAttemptSession | undefined>(undefined)
const hasStartFailed = ref(false)
const startError = ref<unknown>(null)
const isStartPending = ref(false)
const hasGuestSessionFailed = ref(false)
const guestSessionError = ref<unknown>(null)
const mockStartTestAttempt = vi.fn()
const mockCreateGuestSession = vi.fn()
const mockRouterReplace = vi.fn()

vi.mock('vue-router', () => ({ useRouter: () => ({ replace: mockRouterReplace }) }))

vi.mock('~/composables/useQuiz', () => ({
  useStartTestAttempt: () => ({
    mutate: mockStartTestAttempt,
    data: startedSession,
    isError: hasStartFailed,
    error: startError,
    isPending: isStartPending,
  }),
  useCreateGuestSession: () => ({
    mutateAsync: mockCreateGuestSession,
    isError: hasGuestSessionFailed,
    error: guestSessionError,
  }),
}))

// `onMounted` needs a component around the composable
const mountQuizStart = (options: Partial<QuizStartOptions> = {}): QuizStart => {
  const quizStartRef: { current?: QuizStart } = {}
  mount(
    defineComponent({
      setup: () => {
        quizStartRef.current = useQuizStart({ requestedMode: 'random', isGuest: false, ...options })
        return () => null
      },
    }),
  )
  if (!quizStartRef.current) throw new Error('useQuizStart did not run')
  return quizStartRef.current
}

const failStart = (error: unknown): void => {
  hasStartFailed.value = true
  startError.value = error
}

describe('useQuizStart', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    startedSession.value = undefined
    hasStartFailed.value = false
    startError.value = null
    hasGuestSessionFailed.value = false
    guestSessionError.value = null
    mockCreateGuestSession.mockResolvedValue({ expiresAt: '2026-03-08T10:00:00.000Z' })
  })

  it('starts the requested mode on mount and is loading until the session arrives, then ready', async () => {
    const { startState, attemptSession } = mountQuizStart({ requestedMode: 'mistakes' })
    await flushPromises()

    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(mockStartTestAttempt).toHaveBeenCalledWith({ data: { mode: 'mistakes' } })
    expect(startState.value).toEqual({ kind: 'loading' })

    startedSession.value = SESSION
    expect(startState.value).toEqual({ kind: 'ready', session: SESSION })
    expect(attemptSession.value).toEqual(SESSION)
  })

  it('creates a guest session before starting for a guest', async () => {
    mountQuizStart({ isGuest: true })
    await flushPromises()

    expect(mockCreateGuestSession).toHaveBeenCalledOnce()
    expect(mockStartTestAttempt).toHaveBeenCalledOnce()
  })

  it('still starts when the guest session call says a user is already signed in', async () => {
    mockCreateGuestSession.mockRejectedValue(buildApiError(409, 'ALREADY_SIGNED_IN'))
    mountQuizStart({ isGuest: true })
    await flushPromises()

    expect(mockStartTestAttempt).toHaveBeenCalledOnce()
  })

  it('does not start when the guest session call fails otherwise', async () => {
    mockCreateGuestSession.mockRejectedValue(buildApiError(429, 'TOO_MANY_REQUESTS'))
    mountQuizStart({ isGuest: true })
    await flushPromises()

    expect(mockStartTestAttempt).not.toHaveBeenCalled()
  })

  it.each([
    ['guestLimit', buildApiError(403, 'GUEST_LIMIT_REACHED')],
    ['noMistakes', buildApiError(422, 'NO_MISTAKES')],
    ['conflict', buildApiError(409, 'ACTIVE_ATTEMPT_CONFLICT')],
    ['error', buildApiError(503, 'NO_QUESTIONS')],
    ['error', new TypeError('Failed to fetch')],
  ])('maps a failed start to %s by its code', (expectedKind, error) => {
    const { startState, attemptSession } = mountQuizStart()
    failStart(error)

    expect(startState.value.kind).toBe(expectedKind)
    expect(attemptSession.value).toBeUndefined()
  })

  it('reports too many guest sessions with the server message, other session failures as an error', () => {
    const { startState } = mountQuizStart({ isGuest: true })
    hasGuestSessionFailed.value = true
    guestSessionError.value = buildApiError(429, 'TOO_MANY_REQUESTS', 'Забагато спроб')
    expect(startState.value).toEqual({ kind: 'tooManyRequests', message: 'Забагато спроб' })

    guestSessionError.value = buildApiError(500, 'DATA_MISSING')
    expect(startState.value).toEqual({ kind: 'error' })
  })

  it('resumes the active attempt without a mode and keeps its mode in the URL', async () => {
    const { continueActiveAttempt } = mountQuizStart()
    continueActiveAttempt()

    const [variables, callbacks] = mockStartTestAttempt.mock.calls.at(-1) ?? []
    expect(variables).toEqual({ data: {} })
    await callbacks.onSuccess(SESSION)
    expect(mockRouterReplace).toHaveBeenCalledWith({ query: { mode: 'mistakes' } })
  })

  it('finishes the active attempt and starts the requested mode', () => {
    const { finishActiveAndStart } = mountQuizStart({ requestedMode: 'mistakes' })
    finishActiveAndStart()

    expect(mockStartTestAttempt).toHaveBeenLastCalledWith({ data: { mode: 'mistakes', finishActiveAttempt: true } })
  })
})
