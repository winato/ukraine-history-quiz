<template>
  <section :aria-labelledby="titleId">
    <h2 :id="titleId" class="attempt-history-section__title">Ваші результати</h2>

    <AttemptHistoryList
      :attempts="attempts"
      :is-loading="isLoading"
      :is-error="isError"
      :has-next-page="hasNextPage"
      :is-fetching-next-page="isFetchingNextPage"
      :is-fetch-next-page-error="isFetchNextPageError"
      :to-result-path="props.toResultPath"
      :empty-title="props.emptyTitle"
      :empty-hint="props.emptyHint"
      @load-more="loadNextPage"
      @delete-requested="openDialog"
    >
      <template #title="{ attempt }"><slot name="title" :attempt="attempt" /></template>
      <template #badge="{ attempt }"><slot name="badge" :attempt="attempt" /></template>
      <template #score="{ attempt }"><slot name="score" :attempt="attempt" /></template>
    </AttemptHistoryList>

    <ConfirmDialog
      :is-open="isDialogOpen"
      title="Видалити результат?"
      :message="dialogMessage"
      confirm-label="Видалити назавжди"
      :is-pending="isDeleting"
      :error-message="deleteErrorMessage"
      @confirm="confirmDelete"
      @cancel="closeDialog"
    />
  </section>
</template>

<script setup lang="ts" generic="Attempt extends HistoryAttempt">
import { useId } from 'vue'
import type { HistoryAttempt } from '~/components/AttemptHistoryList/AttemptHistoryList.types'
import { useDeleteAttemptDialog } from '~/composables/useDeleteAttemptDialog'
import type { AttemptHistorySectionProps } from './AttemptHistorySection.types'

const props = defineProps<AttemptHistorySectionProps<Attempt>>()
defineSlots<{
  title: (slotProps: { readonly attempt: Attempt }) => unknown
  badge?: (slotProps: { readonly attempt: Attempt }) => unknown
  score: (slotProps: { readonly attempt: Attempt }) => unknown
}>()

const titleId = useId()

const {
  data: attempts,
  isLoading,
  isError,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  fetchNextPage,
} = props.history
const { mutateAsync: deleteAttempt, isPending: isDeleting } = props.deletion

const { isDialogOpen, dialogMessage, deleteErrorMessage, openDialog, closeDialog, confirmDelete } =
  useDeleteAttemptDialog<Attempt>({
    deleteAttempt,
    describeAttempt: (attempt: Attempt): string => props.describeAttempt(attempt),
  })

const loadNextPage = async (): Promise<void> => {
  // Failures surface through `isFetchNextPageError`, which shows the retry button
  await fetchNextPage()
}
</script>

<style lang="scss" scoped>
.attempt-history-section {
  &__title {
    margin: 0 0 1rem;
    font-size: 1.25rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: $color-text-primary;
  }
}
</style>
