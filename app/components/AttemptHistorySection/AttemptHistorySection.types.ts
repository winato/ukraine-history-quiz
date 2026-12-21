import type { Ref } from 'vue'
import type { AttemptHistoryListProps, HistoryAttempt } from '~/components/AttemptHistoryList/AttemptHistoryList.types'
import type { DeleteAttemptDialogOptions } from '~/composables/useDeleteAttemptDialog'

/** What the section reads from `useTestHistory()` / `useExamHistory()`. */
export interface AttemptHistoryQuery<Attempt extends HistoryAttempt> {
  readonly data: Readonly<Ref<ReadonlyArray<Attempt> | undefined>>
  readonly isLoading: Readonly<Ref<boolean>>
  readonly isError: Readonly<Ref<boolean>>
  readonly hasNextPage: Readonly<Ref<boolean>>
  readonly isFetchingNextPage: Readonly<Ref<boolean>>
  readonly isFetchNextPageError: Readonly<Ref<boolean>>
  readonly fetchNextPage: () => Promise<unknown>
}

/** What the section uses of `useDeleteTestAttempt()` / `useDeleteExamAttempt()`. */
export interface DeleteAttemptMutation {
  readonly mutateAsync: (variables: { readonly id: string }) => Promise<unknown>
  readonly isPending: Readonly<Ref<boolean>>
}

export interface AttemptHistorySectionProps<Attempt extends HistoryAttempt>
  extends Pick<AttemptHistoryListProps<Attempt>, 'toResultPath' | 'emptyTitle' | 'emptyHint'>,
    Pick<DeleteAttemptDialogOptions<Attempt>, 'describeAttempt'> {
  /** The whole query, so pages don't repeat its wiring. Must be the same object for the component's lifetime. */
  readonly history: AttemptHistoryQuery<Attempt>
  /** The whole delete mutation, with the same lifetime rule as `history`. */
  readonly deletion: DeleteAttemptMutation
}
