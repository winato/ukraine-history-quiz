import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/vue-query'

/** How long history and summary queries count as fresh: writes invalidate them explicitly anyway. */
export const HISTORY_STALE_TIME_MS = 30_000

interface HistoryPage<Item> {
  readonly items: ReadonlyArray<Item>
  readonly nextCursor?: string | null
}

interface HistoryInfiniteQueryOptions<Item, Page extends HistoryPage<Item>> {
  readonly staleTime: number
  readonly initialPageParam: undefined
  readonly getNextPageParam: (lastPage: Page) => string | undefined
  readonly select: (history: { readonly pages: ReadonlyArray<Page> }) => Array<Item>
}

/**
 * Query options shared by the quiz and exam history: cursor paging (`nextCursor` of the last page) and the
 * pages flattened into one list, newest first.
 */
export const historyInfiniteQueryOptions = <Item, Page extends HistoryPage<Item>>(): HistoryInfiniteQueryOptions<
  Item,
  Page
> => ({
  staleTime: HISTORY_STALE_TIME_MS,
  initialPageParam: undefined,
  getNextPageParam: (lastPage: Page): string | undefined => lastPage.nextCursor ?? undefined,
  select: ({ pages }: { readonly pages: ReadonlyArray<Page> }): Array<Item> => pages.flatMap((page) => [...page.items]),
})

interface DeletedAttemptKeys {
  readonly historyQueryKey: QueryKey
  readonly detailQueryKey: QueryKey
  readonly attemptId: string
}

/**
 * Cache update after a delete: the attempt leaves the loaded history pages at once (no flash of a deleted row),
 * its detail is dropped, and the history is refetched in the background to settle the cursors.
 */
export const removeDeletedAttempt = (
  queryClient: QueryClient,
  { historyQueryKey, detailQueryKey, attemptId }: DeletedAttemptKeys,
): void => {
  queryClient.setQueryData<InfiniteData<HistoryPage<{ readonly id: string }>>>(historyQueryKey, (cachedHistory) =>
    cachedHistory && {
      ...cachedHistory,
      pages: cachedHistory.pages.map((page) => ({
        ...page,
        items: page.items.filter((attempt) => attempt.id !== attemptId),
      })),
    },
  )
  queryClient.removeQueries({ queryKey: detailQueryKey, exact: true })
  void queryClient.invalidateQueries({ queryKey: historyQueryKey, exact: true })
}
