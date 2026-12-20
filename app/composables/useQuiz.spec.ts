// @vitest-environment node
// Node's native fetch is what MSW intercepts reliably; happy-dom's Request cannot be cloned with a
// body, which MSW needs for POST/DELETE. These composables need an app context, not a DOM
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { HttpResponse, http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { createApp, effectScope } from 'vue'
import {
  getCreateGuestSessionMockHandler,
  getCreateGuestSessionResponseMock,
} from '~/api/generated/endpoints/guest/guest.msw'
import {
  getDeleteTestAttemptMockHandler,
  getGetMistakesSummaryMockHandler,
  getListTestAttemptsMockHandler,
  getListTestAttemptsResponseMock,
  getSaveTestAnswerMockHandler,
  getStartTestAttemptMockHandler,
  getStartTestAttemptResponseMock,
  getSubmitTestMockHandler,
} from '~/api/generated/endpoints/tests/tests.msw'
import type { QuestionResponse } from '~/api/generated/model'
import { mockApiServer } from '~~/tests/unit/msw/server'
import {
  useCreateGuestSession,
  useDeleteTestAttempt,
  useMistakesSummary,
  useSaveTestAnswer,
  useStartTestAttempt,
  useSubmitTest,
  useTestHistory,
} from './useQuiz'

interface ComposableRunner {
  readonly queryClient: QueryClient
  readonly runComposable: <ComposableResult>(useComposable: () => ComposableResult) => ComposableResult
}

// vue-query composables need `inject` (app context) and an effect scope, both provided here
// around one shared QueryClient, so several composables can observe the same cache
const createComposableRunner = (): ComposableRunner => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const app = createApp({}).use(VueQueryPlugin, { queryClient })
  const scope = effectScope()

  const runComposable = <ComposableResult>(useComposable: () => ComposableResult): ComposableResult => {
    const composableResult = scope.run(() => app.runWithContext(useComposable))
    if (composableResult === undefined) throw new Error('Composable did not run')
    return composableResult
  }

  return { queryClient, runComposable }
}

const waitForQuery = async (queryResult: { readonly suspense: () => Promise<unknown> }): Promise<void> => {
  await queryResult.suspense()
}

const ATTEMPT_ID = '665f1c2b9a1e4b0012a3b4c6'
const HISTORY_QUERY_KEY = ['infinite', 'api', 'tests']
const MISTAKES_SUMMARY_QUERY_KEY = ['api', 'tests', 'mistakes', 'summary']

const QUESTION: QuestionResponse = {
  id: '665f1c2b9a1e4b0012a3b4c5',
  text: 'Коли Україна проголосила незалежність?',
  options: [{ text: '1989' }, { text: '1991' }],
  category: 'Новітня історія',
  difficulty: 'easy',
}

describe('useQuiz composables over the generated client', () => {
  it('starts an attempt in the requested mode through the contract endpoint', async () => {
    const attemptSession = getStartTestAttemptResponseMock({ id: ATTEMPT_ID, questions: [QUESTION], savedAnswers: [] })
    const startBodies: Array<unknown> = []
    mockApiServer.use(
      getStartTestAttemptMockHandler(async ({ request }) => {
        startBodies.push(await request.json())
        return attemptSession
      }),
    )
    const startMutation = createComposableRunner().runComposable(useStartTestAttempt)

    await startMutation.mutateAsync({ data: { mode: 'mistakes' } })

    expect(startBodies).toEqual([{ mode: 'mistakes' }])
    expect(startMutation.data.value).toEqual(attemptSession)
  })

  it('loads the mistakes summary, and not while disabled', async () => {
    const summaryRequests: Array<string> = []
    mockApiServer.use(
      getGetMistakesSummaryMockHandler(({ request }) => {
        summaryRequests.push(request.url)
        return { count: 4 }
      }),
    )
    const { runComposable } = createComposableRunner()

    runComposable(() => useMistakesSummary(false))
    const summaryQuery = runComposable(useMistakesSummary)
    await waitForQuery(summaryQuery)

    expect(summaryQuery.data.value).toEqual({ count: 4 })
    expect(summaryRequests).toHaveLength(1)
  })

  it('exposes the contract error body on a failed request', async () => {
    mockApiServer.use(
      http.post('*/api/tests/start', () =>
        HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    const startMutation = createComposableRunner().runComposable(useStartTestAttempt)

    await expect(startMutation.mutateAsync({})).rejects.toBeDefined()

    expect(startMutation.error.value?.statusCode).toBe(401)
    expect(startMutation.error.value?.data).toEqual({ statusCode: 401, message: 'Unauthorized' })
  })

  it('creates a guest session through the contract endpoint', async () => {
    const guestSession = getCreateGuestSessionResponseMock({ expiresAt: '2026-03-08T10:00:00.000Z' })
    mockApiServer.use(getCreateGuestSessionMockHandler(guestSession))
    const sessionMutation = createComposableRunner().runComposable(useCreateGuestSession)

    await sessionMutation.mutateAsync()

    expect(sessionMutation.data.value).toEqual(guestSession)
  })

  it.each([409, 429])('exposes the HTTP status %i and message of a rejected guest session', async (statusCode: number) => {
    mockApiServer.use(
      http.post('*/api/guest/session', () => HttpResponse.json({ statusCode, message: 'Rejected' }, { status: statusCode })),
    )
    const sessionMutation = createComposableRunner().runComposable(useCreateGuestSession)

    await expect(sessionMutation.mutateAsync()).rejects.toBeDefined()

    expect(sessionMutation.error.value?.status).toBe(statusCode)
    expect(sessionMutation.error.value?.data?.message).toBe('Rejected')
  })

  it('puts one answer of the attempt', async () => {
    const savedRequests: Array<{ readonly url: string; readonly body: unknown }> = []
    mockApiServer.use(
      getSaveTestAnswerMockHandler(async ({ request }) => {
        savedRequests.push({ url: request.url, body: await request.json() })
      }),
    )
    const saveMutation = createComposableRunner().runComposable(useSaveTestAnswer)
    const attemptAnswer = { questionId: QUESTION.id, selectedOptionIndex: null }

    await saveMutation.mutateAsync({ id: ATTEMPT_ID, data: attemptAnswer })

    expect(savedRequests).toEqual([
      { url: `http://localhost/api/tests/${ATTEMPT_ID}/answers`, body: attemptAnswer },
    ])
  })

  it('submits answers of the attempt and invalidates the cached history and mistakes summary', async () => {
    const submittedBodies: Array<unknown> = []
    mockApiServer.use(
      getSubmitTestMockHandler(async ({ request }) => {
        submittedBodies.push(await request.json())
        return { id: ATTEMPT_ID, score: 1, totalQuestions: 1, percentage: 100, finishReason: 'submitted', mode: 'random' }
      }),
    )
    const { queryClient, runComposable } = createComposableRunner()
    queryClient.setQueryData(HISTORY_QUERY_KEY, { pages: [getListTestAttemptsResponseMock()], pageParams: [undefined] })
    queryClient.setQueryData(MISTAKES_SUMMARY_QUERY_KEY, { count: 1 })
    const submitMutation = runComposable(useSubmitTest)
    const answers = [{ questionId: QUESTION.id, selectedOptionIndex: 1 }]

    const submitResult = await submitMutation.mutateAsync({ id: ATTEMPT_ID, data: { answers } })

    expect(submittedBodies).toEqual([{ answers }])
    expect(submitResult.percentage).toBe(100)
    expect(queryClient.getQueryState(HISTORY_QUERY_KEY)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(MISTAKES_SUMMARY_QUERY_KEY)?.isInvalidated).toBe(true)
  })

  it('removes a deleted attempt from the cached history and invalidates the mistakes summary', async () => {
    const [keptAttempt, deletedAttempt] = getListTestAttemptsResponseMock().items
    if (!keptAttempt || !deletedAttempt) throw new Error('Mock history is too short')
    mockApiServer.use(
      getListTestAttemptsMockHandler({ items: [keptAttempt, deletedAttempt], nextCursor: null }),
      getDeleteTestAttemptMockHandler(),
    )
    const { queryClient, runComposable } = createComposableRunner()
    const historyQuery = runComposable(useTestHistory)
    await waitForQuery(historyQuery)
    expect(historyQuery.data.value).toHaveLength(2)
    queryClient.setQueryData(MISTAKES_SUMMARY_QUERY_KEY, { count: 1 })

    mockApiServer.use(getListTestAttemptsMockHandler({ items: [keptAttempt], nextCursor: null }))
    const deleteMutation = runComposable(useDeleteTestAttempt)
    await deleteMutation.mutateAsync({ id: deletedAttempt.id })

    // Updated from the cache right away, without waiting for the invalidated history to refetch
    expect(historyQuery.data.value).toEqual([keptAttempt])
    expect(queryClient.getQueryState(MISTAKES_SUMMARY_QUERY_KEY)?.isInvalidated).toBe(true)
    await vi.waitFor(() => expect(queryClient.isFetching({ queryKey: HISTORY_QUERY_KEY })).toBe(0))
    expect(historyQuery.data.value).toEqual([keptAttempt])
  })

  it('loads history page by page, following nextCursor, as one flat list', async () => {
    const [firstAttempt, secondAttempt] = getListTestAttemptsResponseMock().items
    if (!firstAttempt || !secondAttempt) throw new Error('Mock history is too short')
    const requestedCursors: Array<string | null> = []
    mockApiServer.use(
      getListTestAttemptsMockHandler(({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor')
        requestedCursors.push(cursor)
        return cursor === null
          ? { items: [firstAttempt], nextCursor: 'page-2' }
          : { items: [secondAttempt], nextCursor: null }
      }),
    )
    const { runComposable } = createComposableRunner()
    const historyQuery = runComposable(useTestHistory)
    await waitForQuery(historyQuery)
    expect(historyQuery.hasNextPage.value).toBe(true)

    await historyQuery.fetchNextPage()

    expect(requestedCursors).toEqual([null, 'page-2'])
    expect(historyQuery.data.value).toEqual([firstAttempt, secondAttempt])
    expect(historyQuery.hasNextPage.value).toBe(false)
  })
})
