// @vitest-environment node
// Node's native fetch is what MSW intercepts reliably; happy-dom's Request cannot be cloned with a
// body, which MSW needs for POST/DELETE. These composables need an app context, not a DOM
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { HttpResponse, http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { createApp, effectScope } from 'vue'
import { getListQuestionsMockHandler } from '~/api/generated/endpoints/questions/questions.msw'
import {
  getDeleteTestAttemptMockHandler,
  getListTestAttemptsMockHandler,
  getListTestAttemptsResponseMock,
  getSubmitTestMockHandler,
} from '~/api/generated/endpoints/tests/tests.msw'
import type { QuestionResponse } from '~/api/generated/model'
import { mockApiServer } from '~~/tests/unit/msw/server'
import { useDeleteTestAttempt, useQuizQuestions, useSubmitTest, useTestHistory } from './useQuiz'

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

const QUESTION: QuestionResponse = {
  id: '665f1c2b9a1e4b0012a3b4c5',
  text: 'Коли Україна проголосила незалежність?',
  options: [{ text: '1989' }, { text: '1991' }],
  category: 'Новітня історія',
  difficulty: 'easy',
}

describe('useQuiz composables over the generated client', () => {
  it('loads questions through the contract endpoint', async () => {
    mockApiServer.use(getListQuestionsMockHandler([QUESTION]))
    const questionsQuery = createComposableRunner().runComposable(useQuizQuestions)
    await waitForQuery(questionsQuery)
    expect(questionsQuery.data.value).toEqual([QUESTION])
  })

  it('exposes the contract error body on a failed request', async () => {
    mockApiServer.use(
      http.get('*/api/questions', () =>
        HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    const questionsQuery = createComposableRunner().runComposable(useQuizQuestions)
    await vi.waitFor(() => expect(questionsQuery.isError.value).toBe(true))
    expect(questionsQuery.error.value?.statusCode).toBe(401)
    expect(questionsQuery.error.value?.data).toEqual({ statusCode: 401, message: 'Unauthorized' })
  })

  it('posts answers and invalidates the cached history after submitting', async () => {
    const submittedBodies: Array<unknown> = []
    mockApiServer.use(
      getSubmitTestMockHandler(async ({ request }) => {
        submittedBodies.push(await request.json())
        return { id: '665f1c2b9a1e4b0012a3b4c6', score: 1, totalQuestions: 1, percentage: 100 }
      }),
    )
    const { queryClient, runComposable } = createComposableRunner()
    queryClient.setQueryData(['api', 'tests'], getListTestAttemptsResponseMock())
    const submitMutation = runComposable(useSubmitTest)
    const answers = [{ questionId: QUESTION.id, selectedOptionIndex: 1 }]

    const submitResult = await submitMutation.mutateAsync({ data: { answers } })

    expect(submittedBodies).toEqual([{ answers }])
    expect(submitResult.percentage).toBe(100)
    expect(queryClient.getQueryState(['api', 'tests'])?.isInvalidated).toBe(true)
  })

  it('removes a deleted attempt from the cached history', async () => {
    const [keptAttempt, deletedAttempt] = getListTestAttemptsResponseMock()
    if (!keptAttempt || !deletedAttempt) throw new Error('Mock history is too short')
    mockApiServer.use(
      getListTestAttemptsMockHandler([keptAttempt, deletedAttempt]),
      getDeleteTestAttemptMockHandler(),
    )
    const { queryClient, runComposable } = createComposableRunner()
    const historyQuery = runComposable(useTestHistory)
    await waitForQuery(historyQuery)
    expect(historyQuery.data.value).toHaveLength(2)

    mockApiServer.use(getListTestAttemptsMockHandler([keptAttempt]))
    const deleteMutation = runComposable(useDeleteTestAttempt)
    await deleteMutation.mutateAsync({ id: deletedAttempt.id })

    // Updated from the cache right away, without waiting for the invalidated history to refetch
    expect(historyQuery.data.value).toEqual([keptAttempt])
    await vi.waitFor(() => expect(queryClient.isFetching({ queryKey: ['api', 'tests'] })).toBe(0))
    expect(historyQuery.data.value).toEqual([keptAttempt])
  })
})
