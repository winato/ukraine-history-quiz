import { useQueryClient } from '@tanstack/vue-query'
import { toValue, type MaybeRefOrGetter } from 'vue'
import {
  getGetMistakesSummaryQueryKey,
  getGetTestAttemptQueryKey,
  getListTestAttemptsInfiniteQueryKey,
  useCreateGuestSession as useCreateGuestSessionMutation,
  useDeleteTestAttempt as useDeleteTestAttemptMutation,
  useGetMistakesSummary,
  useGetTestAttempt,
  useListTestAttemptsInfinite,
  useSaveTestAnswer as useSaveTestAnswerMutation,
  useStartTestAttempt as useStartTestAttemptMutation,
  useSubmitTest as useSubmitTestMutation,
} from '~/api/generated/endpoints'
import { HISTORY_STALE_TIME_MS, historyInfiniteQueryOptions, removeDeletedAttempt } from '~/composables/attempt-cache'
import type { ErrorType } from '~/api/fetcher'
import type { ErrorResponse, TestAttemptPage, TestAttemptSummary } from '~/api/generated/model'
import type { GetMistakesSummaryQueryResult, GetTestAttemptQueryResult } from '~/api/generated/endpoints'

// Thin layer over the orval-generated hooks: it only adds caching policy and cache updates,
// while request/response types come from the API contract

// Without an explicit error generic, `ReturnType` of a generic hook widens the error type to `unknown`
type ApiError = ErrorType<ErrorResponse>

// A mutation, not a query: starting creates an attempt on the server, so it must never be refetched on
// window focus or remount (that could start a new attempt right after submitting the previous one)
export const useStartTestAttempt = (): ReturnType<typeof useStartTestAttemptMutation<ApiError>> =>
  useStartTestAttemptMutation<ApiError>()

// Sets the httpOnly guest cookie (or reuses it), which lets a signed-out visitor start and read one attempt
export const useCreateGuestSession = (): ReturnType<typeof useCreateGuestSessionMutation<ApiError>> =>
  useCreateGuestSessionMutation<ApiError>()

export const useSaveTestAnswer = (): ReturnType<typeof useSaveTestAnswerMutation<ApiError>> =>
  useSaveTestAnswerMutation<ApiError>()

/** Completed attempts, newest first, loaded 10 at a time: call `fetchNextPage` to append the next 10. */
export const useTestHistory = (): ReturnType<
  typeof useListTestAttemptsInfinite<Array<TestAttemptSummary>, ApiError>
> =>
  useListTestAttemptsInfinite<Array<TestAttemptSummary>, ApiError>(undefined, {
    query: historyInfiniteQueryOptions<TestAttemptSummary, TestAttemptPage>(),
  })

export const useTestAttemptDetail = (
  attemptId: MaybeRefOrGetter<string>,
): ReturnType<typeof useGetTestAttempt<GetTestAttemptQueryResult>> =>
  useGetTestAttempt<GetTestAttemptQueryResult>(attemptId)

/**
 * How many questions the user currently gets wrong. User-only on the server: pass `isEnabled` false for a guest.
 * Refetched after a submit or delete, which are the only changes to it.
 */
export const useMistakesSummary = (
  isEnabled: MaybeRefOrGetter<boolean> = true,
): ReturnType<typeof useGetMistakesSummary<GetMistakesSummaryQueryResult, ApiError>> =>
  useGetMistakesSummary<GetMistakesSummaryQueryResult, ApiError>({
    query: { staleTime: HISTORY_STALE_TIME_MS, enabled: (): boolean => toValue(isEnabled) },
  })

export const useSubmitTest = (): ReturnType<typeof useSubmitTestMutation<ApiError>> => {
  const queryClient = useQueryClient()

  return useSubmitTestMutation<ApiError>({
    mutation: {
      onSuccess: (): void => {
        // Invalidate history so it re-fetches (every loaded page) after a new attempt is saved; not awaited
        // so the mutation resolves right away
        void queryClient.invalidateQueries({ queryKey: getListTestAttemptsInfiniteQueryKey(), exact: true })
        void queryClient.invalidateQueries({ queryKey: getGetMistakesSummaryQueryKey(), exact: true })
      },
    },
  })
}

export const useDeleteTestAttempt = (): ReturnType<typeof useDeleteTestAttemptMutation<ApiError>> => {
  const queryClient = useQueryClient()

  return useDeleteTestAttemptMutation<ApiError>({
    mutation: {
      onSuccess: (_deleteResult: unknown, { id: attemptId }): void => {
        removeDeletedAttempt(queryClient, {
          historyQueryKey: getListTestAttemptsInfiniteQueryKey(),
          detailQueryKey: getGetTestAttemptQueryKey(attemptId),
          attemptId,
        })
        // Mistakes are recomputed from the attempts that remain
        void queryClient.invalidateQueries({ queryKey: getGetMistakesSummaryQueryKey(), exact: true })
      },
    },
  })
}
