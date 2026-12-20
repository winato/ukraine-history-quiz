import { useQueryClient } from '@tanstack/vue-query'
import { toValue, type MaybeRefOrGetter } from 'vue'
import {
  getGetExamAttemptQueryKey,
  getListExamAttemptsInfiniteQueryKey,
  getListExamVariantsQueryKey,
  useDeleteExamAttempt as useDeleteExamAttemptMutation,
  useGetExamAttempt,
  useListExamAttemptsInfinite,
  useListExamVariants,
  useSaveExamAnswer as useSaveExamAnswerMutation,
  useStartExamAttempt as useStartExamAttemptMutation,
  useSubmitExamAttempt as useSubmitExamAttemptMutation,
} from '~/api/generated/endpoints'
import type { ErrorType } from '~/api/fetcher'
import type { ErrorResponse, ExamAttemptPage, ExamAttemptSummary } from '~/api/generated/model'
import type { GetExamAttemptQueryResult, ListExamVariantsQueryResult } from '~/api/generated/endpoints'

// The exam counterpart of `useQuiz.ts`: the only place the app touches the `exams` hooks. Same policy:
// starting is a mutation (never refetched), history is an infinite query, writes invalidate what they change

type ApiError = ErrorType<ErrorResponse>

/**
 * Variants with the user's active attempt and best score on each: both change on submit, delete and start.
 * `isEnabled` false defers the request (the take page only needs it to find the active attempt's variant).
 */
export const useExamVariants = (
  isEnabled: MaybeRefOrGetter<boolean> = true,
): ReturnType<typeof useListExamVariants<ListExamVariantsQueryResult, ApiError>> =>
  useListExamVariants<ListExamVariantsQueryResult, ApiError>({
    query: { staleTime: 30_000, enabled: (): boolean => toValue(isEnabled) },
  })

export const useStartExamAttempt = (): ReturnType<typeof useStartExamAttemptMutation<ApiError>> => {
  const queryClient = useQueryClient()

  return useStartExamAttemptMutation<ApiError>({
    mutation: {
      // A new or replaced attempt changes the variants' active attempt (and best score, after `finishActiveAttempt`)
      onSuccess: (): void => {
        void queryClient.invalidateQueries({ queryKey: getListExamVariantsQueryKey(), exact: true })
        void queryClient.invalidateQueries({ queryKey: getListExamAttemptsInfiniteQueryKey(), exact: true })
      },
    },
  })
}

export const useSaveExamAnswer = (): ReturnType<typeof useSaveExamAnswerMutation<ApiError>> =>
  useSaveExamAnswerMutation<ApiError>()

const flattenHistoryPages = ({ pages }: { readonly pages: ReadonlyArray<ExamAttemptPage> }): Array<ExamAttemptSummary> =>
  pages.flatMap((page) => page.items)

/** Completed exam attempts, newest first, 10 at a time: call `fetchNextPage` to append the next 10. */
export const useExamHistory = (): ReturnType<
  typeof useListExamAttemptsInfinite<Array<ExamAttemptSummary>, ApiError>
> =>
  useListExamAttemptsInfinite<Array<ExamAttemptSummary>, ApiError>(undefined, {
    query: {
      staleTime: 30_000,
      initialPageParam: undefined,
      getNextPageParam: (lastPage: ExamAttemptPage): string | undefined => lastPage.nextCursor ?? undefined,
      select: flattenHistoryPages,
    },
  })

export const useExamAttemptDetail = (
  attemptId: MaybeRefOrGetter<string>,
): ReturnType<typeof useGetExamAttempt<GetExamAttemptQueryResult, ApiError>> =>
  useGetExamAttempt<GetExamAttemptQueryResult, ApiError>(attemptId)

export const useSubmitExamAttempt = (): ReturnType<typeof useSubmitExamAttemptMutation<ApiError>> => {
  const queryClient = useQueryClient()

  return useSubmitExamAttemptMutation<ApiError>({
    mutation: {
      // Not awaited, so the mutation resolves right away and the page can navigate to the result
      onSuccess: (): void => {
        void queryClient.invalidateQueries({ queryKey: getListExamAttemptsInfiniteQueryKey(), exact: true })
        void queryClient.invalidateQueries({ queryKey: getListExamVariantsQueryKey(), exact: true })
      },
    },
  })
}

export const useDeleteExamAttempt = (): ReturnType<typeof useDeleteExamAttemptMutation<ApiError>> => {
  const queryClient = useQueryClient()

  return useDeleteExamAttemptMutation<ApiError>({
    mutation: {
      onSuccess: (_deleteResult: unknown, { id: attemptId }): void => {
        queryClient.setQueryData(getListExamAttemptsInfiniteQueryKey(), (cachedHistory) =>
          cachedHistory && {
            ...cachedHistory,
            pages: cachedHistory.pages.map((page) => ({
              ...page,
              items: page.items.filter((attempt) => attempt.id !== attemptId),
            })),
          },
        )
        queryClient.removeQueries({ queryKey: getGetExamAttemptQueryKey(attemptId), exact: true })
        void queryClient.invalidateQueries({ queryKey: getListExamAttemptsInfiniteQueryKey(), exact: true })
        // The best score may have been the deleted attempt's
        void queryClient.invalidateQueries({ queryKey: getListExamVariantsQueryKey(), exact: true })
      },
    },
  })
}
