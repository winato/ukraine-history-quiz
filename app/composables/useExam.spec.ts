// @vitest-environment node
// Node's native fetch is what MSW intercepts reliably; happy-dom's Request cannot be cloned with a body
import { describe, expect, it, vi } from 'vitest'
import {
  getDeleteExamAttemptMockHandler,
  getListExamAttemptsMockHandler,
  getListExamAttemptsResponseMock,
  getListExamVariantsMockHandler,
  getListExamVariantsResponseMock,
  getSaveExamAnswerMockHandler,
  getStartExamAttemptMockHandler,
  getStartExamAttemptResponseMock,
  getSubmitExamAttemptMockHandler,
  getSubmitExamAttemptResponseMock,
} from '~/api/generated/endpoints/exams/exams.msw'
import type { ExamAnswer } from '~/api/generated/model'
import { createComposableRunner, waitForQuery } from '~~/tests/unit/composable-runner'
import { mockApiServer } from '~~/tests/unit/msw/server'
import {
  useDeleteExamAttempt,
  useExamHistory,
  useExamVariants,
  useSaveExamAnswer,
  useStartExamAttempt,
  useSubmitExamAttempt,
} from './useExam'

const ATTEMPT_ID = '665f1c2b9a1e4b0012a3b4c6'
const HISTORY_QUERY_KEY = ['infinite', 'api', 'exam-attempts']
const VARIANTS_QUERY_KEY = ['api', 'exams']

const seedCaches = (queryClient: ReturnType<typeof createComposableRunner>['queryClient']): void => {
  queryClient.setQueryData(HISTORY_QUERY_KEY, { pages: [getListExamAttemptsResponseMock()], pageParams: [undefined] })
  queryClient.setQueryData(VARIANTS_QUERY_KEY, getListExamVariantsResponseMock())
}

describe('useExam composables over the generated client', () => {
  it('loads the variants, and not while disabled', async () => {
    const variants = getListExamVariantsResponseMock()
    const variantRequests: Array<string> = []
    mockApiServer.use(
      getListExamVariantsMockHandler(({ request }) => {
        variantRequests.push(request.url)
        return variants
      }),
    )
    const { runComposable } = createComposableRunner()

    runComposable(() => useExamVariants(false))
    const variantsQuery = runComposable(useExamVariants)
    await waitForQuery(variantsQuery)

    expect(variantsQuery.data.value).toEqual(variants)
    expect(variantRequests).toHaveLength(1)
  })

  it('starts an attempt on the variant and invalidates the variants and history', async () => {
    const session = getStartExamAttemptResponseMock({ id: ATTEMPT_ID })
    const startRequests: Array<{ readonly url: string; readonly body: unknown }> = []
    mockApiServer.use(
      getStartExamAttemptMockHandler(async ({ request }) => {
        startRequests.push({ url: request.url, body: await request.json() })
        return session
      }),
    )
    const { queryClient, runComposable } = createComposableRunner()
    seedCaches(queryClient)
    const startMutation = runComposable(useStartExamAttempt)

    await startMutation.mutateAsync({ slug: 'nmt-2026-demo', data: { finishActiveAttempt: true } })

    expect(startRequests).toEqual([
      { url: 'http://localhost/api/exams/nmt-2026-demo/start', body: { finishActiveAttempt: true } },
    ])
    expect(queryClient.getQueryState(VARIANTS_QUERY_KEY)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(HISTORY_QUERY_KEY)?.isInvalidated).toBe(true)
  })

  it('puts one task\'s answer', async () => {
    const savedBodies: Array<unknown> = []
    mockApiServer.use(
      getSaveExamAnswerMockHandler(async ({ request }) => {
        savedBodies.push(await request.json())
      }),
    )
    const answer: ExamAnswer = { taskNumber: 21, type: 'matching', optionIndexes: [1, null, 1, null] }

    await createComposableRunner().runComposable(useSaveExamAnswer).mutateAsync({ id: ATTEMPT_ID, data: answer })

    expect(savedBodies).toEqual([answer])
  })

  it('submits and invalidates the history and the variants (best score, active attempt)', async () => {
    const summary = getSubmitExamAttemptResponseMock({ id: ATTEMPT_ID })
    mockApiServer.use(getSubmitExamAttemptMockHandler(summary))
    const { queryClient, runComposable } = createComposableRunner()
    seedCaches(queryClient)

    const submitResult = await runComposable(useSubmitExamAttempt).mutateAsync({ id: ATTEMPT_ID, data: { answers: [] } })

    expect(submitResult).toEqual(summary)
    expect(queryClient.getQueryState(HISTORY_QUERY_KEY)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(VARIANTS_QUERY_KEY)?.isInvalidated).toBe(true)
  })

  it('removes a deleted attempt from the cached history and invalidates the variants', async () => {
    const [keptAttempt, deletedAttempt] = getListExamAttemptsResponseMock().items
    if (!keptAttempt || !deletedAttempt) throw new Error('Mock history is too short')
    mockApiServer.use(
      getListExamAttemptsMockHandler({ items: [keptAttempt, deletedAttempt], nextCursor: null }),
      getDeleteExamAttemptMockHandler(),
    )
    const { queryClient, runComposable } = createComposableRunner()
    const historyQuery = runComposable(useExamHistory)
    await waitForQuery(historyQuery)
    queryClient.setQueryData(VARIANTS_QUERY_KEY, getListExamVariantsResponseMock())

    mockApiServer.use(getListExamAttemptsMockHandler({ items: [keptAttempt], nextCursor: null }))
    await runComposable(useDeleteExamAttempt).mutateAsync({ id: deletedAttempt.id })

    expect(historyQuery.data.value).toEqual([keptAttempt])
    expect(queryClient.getQueryState(VARIANTS_QUERY_KEY)?.isInvalidated).toBe(true)
    await vi.waitFor(() => expect(queryClient.isFetching({ queryKey: HISTORY_QUERY_KEY })).toBe(0))
  })

  it('loads history page by page, following nextCursor, as one flat list', async () => {
    const [firstAttempt, secondAttempt] = getListExamAttemptsResponseMock().items
    if (!firstAttempt || !secondAttempt) throw new Error('Mock history is too short')
    const requestedCursors: Array<string | null> = []
    mockApiServer.use(
      getListExamAttemptsMockHandler(({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor')
        requestedCursors.push(cursor)
        return cursor === null ? { items: [firstAttempt], nextCursor: 'page-2' } : { items: [secondAttempt], nextCursor: null }
      }),
    )
    const historyQuery = createComposableRunner().runComposable(useExamHistory)
    await waitForQuery(historyQuery)

    await historyQuery.fetchNextPage()

    expect(requestedCursors).toEqual([null, 'page-2'])
    expect(historyQuery.data.value).toEqual([firstAttempt, secondAttempt])
    expect(historyQuery.hasNextPage.value).toBe(false)
  })
})
