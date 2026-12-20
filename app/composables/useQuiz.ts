import { useQueryClient } from '@tanstack/vue-query'
import type { MaybeRefOrGetter } from 'vue'
import {
  getGetTestAttemptQueryKey,
  getListTestAttemptsQueryKey,
  useDeleteTestAttempt as useDeleteTestAttemptMutation,
  useGetTestAttempt,
  useListTestAttempts,
  useSaveTestAnswer as useSaveTestAnswerMutation,
  useStartTestAttempt as useStartTestAttemptMutation,
  useSubmitTest as useSubmitTestMutation,
} from '~/api/generated/endpoints'
import type { ErrorType } from '~/api/fetcher'
import type { ErrorResponse } from '~/api/generated/model'
import type {
  ListTestAttemptsQueryResult,
  GetTestAttemptQueryResult,
} from '~/api/generated/endpoints'

// Thin layer over the orval-generated hooks: it only adds caching policy and cache updates,
// while request/response types come from the API contract

// Without an explicit error generic, `ReturnType` of a generic hook widens the error type to `unknown`
type ApiError = ErrorType<ErrorResponse>

// A mutation, not a query: starting creates an attempt on the server, so it must never be refetched on
// window focus or remount (that could start a new attempt right after submitting the previous one)
export const useStartTestAttempt = (): ReturnType<typeof useStartTestAttemptMutation<ApiError>> =>
  useStartTestAttemptMutation<ApiError>()

export const useSaveTestAnswer = (): ReturnType<typeof useSaveTestAnswerMutation<ApiError>> =>
  useSaveTestAnswerMutation<ApiError>()

export const useTestHistory = (): ReturnType<typeof useListTestAttempts<ListTestAttemptsQueryResult>> =>
  useListTestAttempts<ListTestAttemptsQueryResult>({ query: { staleTime: 30_000 } })

export const useTestAttemptDetail = (
  attemptId: MaybeRefOrGetter<string>,
): ReturnType<typeof useGetTestAttempt<GetTestAttemptQueryResult>> =>
  useGetTestAttempt<GetTestAttemptQueryResult>(attemptId)

export const useSubmitTest = (): ReturnType<typeof useSubmitTestMutation<ApiError>> => {
  const queryClient = useQueryClient()

  return useSubmitTestMutation<ApiError>({
    mutation: {
      onSuccess: (): void => {
        // Invalidate history so it re-fetches after a new attempt is saved; not awaited so the
        // mutation resolves right away. `exact` keeps cached attempt details (same key prefix) untouched
        void queryClient.invalidateQueries({ queryKey: getListTestAttemptsQueryKey(), exact: true })
      },
    },
  })
}

export const useDeleteTestAttempt = (): ReturnType<typeof useDeleteTestAttemptMutation<ApiError>> => {
  const queryClient = useQueryClient()

  return useDeleteTestAttemptMutation<ApiError>({
    mutation: {
      onSuccess: (_deleteResult: unknown, { id: attemptId }): void => {
        queryClient.setQueryData(getListTestAttemptsQueryKey(), (cachedHistory) =>
          cachedHistory?.filter((attempt) => attempt.id !== attemptId),
        )
        queryClient.removeQueries({ queryKey: getGetTestAttemptQueryKey(attemptId), exact: true })
        void queryClient.invalidateQueries({ queryKey: getListTestAttemptsQueryKey(), exact: true })
      },
    },
  })
}
