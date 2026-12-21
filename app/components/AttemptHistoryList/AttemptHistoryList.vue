<template>
  <div v-if="props.isLoading" class="attempt-history-list__skeletons">
    <div v-for="skeletonIndex in 3" :key="skeletonIndex" class="attempt-history-list__skeleton" />
  </div>

  <div v-else-if="hasLoadFailed" class="attempt-history-list__error">
    Не вдалося завантажити історію. Спробуйте оновити сторінку.
  </div>

  <div v-else-if="!props.attempts || props.attempts.length === 0" class="attempt-history-list__empty">
    <p class="attempt-history-list__empty-title">{{ props.emptyTitle }}</p>
    <p v-if="props.emptyHint" class="attempt-history-list__empty-hint">{{ props.emptyHint }}</p>
  </div>

  <div v-else class="attempt-history-list">
    <div v-for="attempt in props.attempts" :key="attempt.id" class="attempt-history-list__item">
      <NuxtLink :to="props.toResultPath(attempt.id)" class="attempt-history-list__link">
        <div>
          <p class="attempt-history-list__title"><slot name="title" :attempt="attempt" /></p>
          <p class="attempt-history-list__meta">
            <span class="attempt-history-list__date">{{ formatDate(attempt.completedAt) }}</span>
            <slot name="badge" :attempt="attempt" />
            <AttemptFinishInfo
              :finish-reason="attempt.finishReason"
              :started-at="attempt.startedAt"
              :completed-at="attempt.completedAt"
            />
          </p>
        </div>
        <slot name="score" :attempt="attempt" />
      </NuxtLink>
      <button
        type="button"
        class="attempt-history-list__delete"
        :aria-label="`Видалити результат від ${formatDate(attempt.completedAt)}`"
        @click="emit('deleteRequested', attempt)"
      >
        Видалити
      </button>
    </div>
    <HistoryLoadMore
      :has-next-page="props.hasNextPage"
      :is-fetching-next-page="props.isFetchingNextPage"
      :has-fetch-failed="props.isFetchNextPageError"
      @load-more="emit('loadMore')"
    />
  </div>
</template>

<script setup lang="ts" generic="Attempt extends HistoryAttempt">
import { computed } from 'vue'
import { formatDate } from '~/utils/format'
import type { HistoryAttempt } from './AttemptHistoryList.types'

interface AttemptHistoryListProps {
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

const props = defineProps<AttemptHistoryListProps>()
const emit = defineEmits<{
  loadMore: []
  deleteRequested: [attempt: Attempt]
}>()
defineSlots<{
  title: (slotProps: { readonly attempt: Attempt }) => unknown
  badge?: (slotProps: { readonly attempt: Attempt }) => unknown
  score: (slotProps: { readonly attempt: Attempt }) => unknown
}>()

// A failed next page or background refetch also sets `isError`; the loaded attempts stay on screen then
const hasLoadFailed = computed((): boolean => props.isError && props.attempts === undefined)
</script>

<style lang="scss" scoped>
.attempt-history-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;

  &__skeletons {
    @include skeleton-stack;
  }

  &__skeleton {
    @include skeleton-block($height: 5rem);
  }

  &__error {
    @include load-error;
  }

  &__empty {
    padding: 3rem;
    text-align: center;
    background: $color-surface;
    border: 2px dashed $color-border;
    border-radius: $radius-xl;
  }

  &__empty-title {
    margin: 0;
    font-size: 1.1rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__empty-hint {
    margin: 0.5rem 0 0;
    font-size: 0.875rem;
    font-weight: 300;
    color: $color-text-muted;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding-right: 1rem;
    background: $color-surface;
    border-radius: $radius-lg;
    box-shadow: $shadow-sm;
    transition: box-shadow 0.15s, transform 0.15s;

    &:hover {
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.09);
      transform: translateY(-1px);
    }
  }

  &__link {
    display: flex;
    flex: 1;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 1.25rem 0.5rem 1.25rem 1.5rem;
    text-decoration: none;
  }

  &__title {
    margin: 0 0 0.25rem;
    font-size: 0.95rem;
    font-weight: 500;
    color: $color-text-primary;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
  }

  &__date {
    font-size: 0.8rem;
    font-weight: 300;
    color: $color-text-muted;
  }

  &__delete {
    padding: 0.4rem 0.75rem;
    font-family: $font-primary;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-error;
    background: transparent;
    border: 1.5px solid transparent;
    border-radius: $radius-sm;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:hover,
    &:focus-visible {
      background: $color-error-bg;
      border-color: $color-error-border;
    }
  }
}
</style>
