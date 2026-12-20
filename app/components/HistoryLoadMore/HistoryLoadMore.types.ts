export interface HistoryLoadMoreProps {
  readonly hasNextPage: boolean
  readonly isFetchingNextPage: boolean
  readonly hasFetchFailed: boolean
}

export type HistoryLoadMoreEmits = {
  loadMore: []
}
