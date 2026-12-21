import type { FinishReason } from '~/api/generated/model'

/** What the list itself reads from a completed quiz or exam attempt; the slots get the full one. */
export interface HistoryAttempt {
  readonly id: string
  readonly finishReason: FinishReason
  /** Missing on legacy attempts. */
  readonly startedAt?: string
  readonly completedAt: string
}

export interface AttemptHistoryListProps<Attempt extends HistoryAttempt> {
  /** All loaded pages, newest first; `undefined` until the first one arrives. */
  readonly attempts: ReadonlyArray<Attempt> | undefined
  readonly isLoading: boolean
  readonly isError: boolean
  readonly hasNextPage: boolean
  readonly isFetchingNextPage: boolean
  readonly isFetchNextPageError: boolean
  readonly toResultPath: (attemptId: string) => string
  readonly emptyTitle: string
  readonly emptyHint?: string
}

export type AttemptHistoryListEmits<Attempt extends HistoryAttempt> = {
  loadMore: []
  deleteRequested: [attempt: Attempt]
}
