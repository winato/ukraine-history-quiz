import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import type { ExamAttemptSession, ExamVariantSummary } from '~/api/generated/model'
import { buildApiError } from '~~/tests/unit/api-error'
import { useExamStart, type ExamStart } from './useExamStart'

const VARIANT_SLUG = 'nmt-2026-demo'
const ACTIVE_VARIANT_SLUG = 'nmt-2024-demo'

const SESSION: ExamAttemptSession = {
  id: 'exam-attempt-1',
  variant: { slug: VARIANT_SLUG, title: 'НМТ 2026', year: 2026 },
  tasks: [],
  savedAnswers: [],
  startedAt: '2026-03-01T10:00:00.000Z',
  expiresAt: '2026-03-01T11:00:00.000Z',
  serverNow: '2026-03-01T10:00:00.000Z',
}

const buildVariant = (overrides: Partial<ExamVariantSummary>): ExamVariantSummary => ({
  slug: VARIANT_SLUG,
  title: 'НМТ',
  year: 2026,
  taskCount: 30,
  maxPoints: 54,
  durationSeconds: 3600,
  ...overrides,
})

const startedSession = ref<ExamAttemptSession | undefined>(undefined)
const hasStartFailed = ref(false)
const startError = ref<unknown>(null)
const isStartPending = ref(false)
const examVariants = ref<Array<ExamVariantSummary> | undefined>(undefined)
const mockStartExamAttempt = vi.fn()
const mockUseExamVariants = vi.fn()
const mockRouterReplace = vi.fn()

vi.mock('vue-router', () => ({ useRouter: () => ({ replace: mockRouterReplace }) }))

vi.mock('~/composables/useExam', () => ({
  useStartExamAttempt: () => ({
    mutate: mockStartExamAttempt,
    data: startedSession,
    isError: hasStartFailed,
    error: startError,
    isPending: isStartPending,
  }),
  useExamVariants: (isEnabled: () => boolean) => {
    mockUseExamVariants(isEnabled)
    return { data: examVariants }
  },
}))

// `onMounted` needs a component around the composable
const mountExamStart = (variantSlug: string | undefined = VARIANT_SLUG): ExamStart => {
  const examStartRef: { current?: ExamStart } = {}
  mount(
    defineComponent({
      setup: () => {
        examStartRef.current = useExamStart(variantSlug)
        return () => null
      },
    }),
  )
  if (!examStartRef.current) throw new Error('useExamStart did not run')
  return examStartRef.current
}

const failStart = (error: unknown): void => {
  hasStartFailed.value = true
  startError.value = error
}

describe('useExamStart', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    startedSession.value = undefined
    hasStartFailed.value = false
    startError.value = null
    isStartPending.value = false
    examVariants.value = undefined
  })

  it('starts the variant on mount and is loading until the session arrives, then ready', () => {
    const { startState, attemptSession } = mountExamStart()
    expect(mockStartExamAttempt).toHaveBeenCalledExactlyOnceWith({ slug: VARIANT_SLUG, data: {} })
    expect(startState.value).toEqual({ kind: 'loading' })

    startedSession.value = SESSION
    expect(startState.value).toEqual({ kind: 'ready', session: SESSION })
    expect(attemptSession.value).toEqual(SESSION)
  })

  it('starts nothing without a variant', () => {
    // An empty query value, as a default parameter would replace `undefined`
    const { startState } = mountExamStart('')
    expect(mockStartExamAttempt).not.toHaveBeenCalled()
    expect(startState.value).toEqual({ kind: 'unknownVariant' })
  })

  it.each([
    ['unknownVariant', buildApiError(404, 'EXAM_VARIANT_NOT_FOUND')],
    ['conflict', buildApiError(409, 'ACTIVE_ATTEMPT_CONFLICT')],
    ['error', buildApiError(500, 'DATA_MISSING')],
    ['error', new TypeError('Failed to fetch')],
  ])('maps a failed start to %s by its code', (expectedKind, error) => {
    const { startState, attemptSession } = mountExamStart()
    failStart(error)
    expect(startState.value.kind).toBe(expectedKind)
    expect(attemptSession.value).toBeUndefined()
  })

  it('loads the variants only for a conflict', () => {
    mountExamStart()
    const [isEnabled] = mockUseExamVariants.mock.calls[0]!
    expect(isEnabled()).toBe(false)
    failStart(buildApiError(409, 'ACTIVE_ATTEMPT_CONFLICT'))
    expect(isEnabled()).toBe(true)
  })

  it('continues the active attempt on its variant once that is known', async () => {
    const { isChoiceDisabled, continueActiveAttempt } = mountExamStart()
    mockStartExamAttempt.mockClear()
    expect(isChoiceDisabled.value).toBe(true)
    await continueActiveAttempt()
    expect(mockStartExamAttempt).not.toHaveBeenCalled()

    examVariants.value = [buildVariant({}), buildVariant({ slug: ACTIVE_VARIANT_SLUG, activeAttemptId: 'exam-attempt-0' })]
    expect(isChoiceDisabled.value).toBe(false)
    await continueActiveAttempt()
    expect(mockStartExamAttempt).toHaveBeenCalledExactlyOnceWith({ slug: ACTIVE_VARIANT_SLUG, data: {} })
    expect(mockRouterReplace).toHaveBeenCalledWith({ query: { variant: ACTIVE_VARIANT_SLUG } })

    isStartPending.value = true
    expect(isChoiceDisabled.value).toBe(true)
  })

  it('finishes the active attempt and starts the requested variant', () => {
    const { finishActiveAndStart } = mountExamStart()
    finishActiveAndStart()
    expect(mockStartExamAttempt).toHaveBeenLastCalledWith({ slug: VARIANT_SLUG, data: { finishActiveAttempt: true } })
  })
})
