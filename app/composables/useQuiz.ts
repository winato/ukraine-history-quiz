import { useQueryClient } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import {
  getGetTestAttemptQueryKey,
  getListTestAttemptsQueryKey,
  useDeleteTestAttempt as useDeleteTestAttemptMutation,
  useGetTestAttempt,
  useListQuestions,
  useListTestAttempts,
  useSubmitTest as useSubmitTestMutation,
} from '~/api/generated/endpoints'
import type {
  ListQuestionsQueryResult,
  ListTestAttemptsQueryResult,
  GetTestAttemptQueryResult,
} from '~/api/generated/endpoints'

// Thin layer over the orval-generated hooks: it only adds caching policy and cache updates,
// while request/response types come from the API contract

export const useQuizQuestions = (): ReturnType<typeof useListQuestions<ListQuestionsQueryResult>> =>
  // Questions are refetched each time the user starts a new quiz
  useListQuestions<ListQuestionsQueryResult>({ query: { staleTime: 0 } })

export const useTestHistory = (): ReturnType<typeof useListTestAttempts<ListTestAttemptsQueryResult>> =>
  useListTestAttempts<ListTestAttemptsQueryResult>({ query: { staleTime: 30_000 } })

export const useTestAttemptDetail = (
  attemptId: MaybeRefOrGetter<string>,
): ReturnType<typeof useGetTestAttempt<GetTestAttemptQueryResult>> =>
  useGetTestAttempt<GetTestAttemptQueryResult>(attemptId)

export const useSubmitTest = (): ReturnType<typeof useSubmitTestMutation> => {
  const queryClient = useQueryClient()

  return useSubmitTestMutation({
    mutation: {
      onSuccess: (): void => {
        // Invalidate history so it re-fetches after a new attempt is saved; not awaited so the
        // mutation resolves right away. `exact` keeps cached attempt details (same key prefix) untouched
        void queryClient.invalidateQueries({ queryKey: getListTestAttemptsQueryKey(), exact: true })
      },
    },
  })
}

export const useDeleteTestAttempt = (): ReturnType<typeof useDeleteTestAttemptMutation> => {
  const queryClient = useQueryClient()

  return useDeleteTestAttemptMutation({
    mutation: {
      onSuccess: (_deleteResult: void, { id: attemptId }): void => {
        queryClient.setQueryData(getListTestAttemptsQueryKey(), (cachedHistory) =>
          cachedHistory?.filter((attempt) => attempt.id !== attemptId),
        )
        queryClient.removeQueries({ queryKey: getGetTestAttemptQueryKey(attemptId), exact: true })
        void queryClient.invalidateQueries({ queryKey: getListTestAttemptsQueryKey(), exact: true })
      },
    },
  })
}
