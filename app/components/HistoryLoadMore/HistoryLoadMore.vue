<template>
  <div class="history-load-more">
    <div v-if="props.isFetchingNextPage" class="history-load-more__skeletons" aria-hidden="true">
      <div v-for="skeletonIndex in 2" :key="skeletonIndex" class="history-load-more__skeleton" />
    </div>
    <p class="history-load-more__status" role="status">{{ statusMessage }}</p>
    <button
      v-if="props.hasFetchFailed"
      type="button"
      class="history-load-more__retry"
      @click="emit('loadMore')"
    >
      Спробувати знову
    </button>
    <div v-else-if="props.hasNextPage" ref="sentinel" class="history-load-more__sentinel" />
  </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef, watchEffect } from 'vue'
import { useElementVisibility } from '~/composables/useElementVisibility'

interface HistoryLoadMoreProps {
  readonly hasNextPage: boolean
  readonly isFetchingNextPage: boolean
  readonly hasFetchFailed: boolean
}

const props = defineProps<HistoryLoadMoreProps>()
const emit = defineEmits<{
  loadMore: []
}>()

// Starts loading a bit before the user reaches the end, so the list rarely visibly stops
const PRELOAD_MARGIN = '300px'

const sentinel = useTemplateRef<HTMLElement>('sentinel')
const isSentinelVisible = useElementVisibility(sentinel, PRELOAD_MARGIN)

// A state check rather than an observer callback: the sentinel can stay in view after a short page
// loads (tall screens), and the observer reports nothing new then, yet the next page is still needed
watchEffect(() => {
  if (isSentinelVisible.value && props.hasNextPage && !props.isFetchingNextPage && !props.hasFetchFailed) {
    emit('loadMore')
  }
})

const statusMessage = computed((): string => {
  if (props.hasFetchFailed) return 'Не вдалося завантажити наступні тести.'
  if (props.isFetchingNextPage) return 'Завантажуємо ще тести…'
  return ''
})
</script>

<style lang="scss" scoped>
.history-load-more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.75rem;

  &__skeletons {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: 100%;
  }

  &__skeleton {
    height: 5rem;
    border-radius: $radius-lg;

    @include skeleton;
  }

  &__status {
    margin: 0;
    font-size: 0.875rem;
    color: $color-text-secondary;
  }

  &__retry {
    padding: 0.45rem 1rem;
    font-size: 0.85rem;

    @include button-primary;
  }

  &__sentinel {
    width: 100%;
    height: 1px;
  }
}
</style>
