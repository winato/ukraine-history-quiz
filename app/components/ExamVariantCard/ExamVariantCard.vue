<template>
  <article :class="['exam-variant-card', { 'exam-variant-card--active': isActive }]" :aria-labelledby="titleId">
    <h3 :id="titleId" class="exam-variant-card__title">{{ props.variant.title }}</h3>
    <p class="exam-variant-card__meta">{{ metaText }}</p>
    <p class="exam-variant-card__status">{{ statusText }}</p>
    <NuxtLink :to="takePath" class="exam-variant-card__action" :aria-describedby="titleId">
      {{ isActive ? 'Продовжити' : 'Почати' }}
    </NuxtLink>
  </article>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import type { ExamVariantSummary } from '~/api/generated/model'
import { formatPoints } from '~/utils/exam'

interface ExamVariantCardProps {
  readonly variant: ExamVariantSummary
}

const props = defineProps<ExamVariantCardProps>()

const SECONDS_PER_MINUTE = 60

const titleId = useId()

const isActive = computed((): boolean => props.variant.activeAttemptId !== undefined)
const takePath = computed((): string => `/exam/take?variant=${props.variant.slug}`)

const metaText = computed(
  (): string =>
    `${props.variant.taskCount} завдань · ${Math.round(props.variant.durationSeconds / SECONDS_PER_MINUTE)} хв · ${formatPoints(props.variant.maxPoints)}`,
)

const statusText = computed((): string => {
  if (isActive.value) return 'Є незавершена спроба'
  if (props.variant.bestScore === undefined) return 'Ще не проходили'
  return `Найкращий результат: ${props.variant.bestScore} / ${props.variant.maxPoints}`
})
</script>

<style lang="scss" scoped>
.exam-variant-card {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 1.5rem;
  background: $color-surface;
  border: 1.5px solid transparent;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;

  &--active {
    border-color: $color-primary-border;
  }

  &__title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__meta {
    margin: 0;
    font-size: 0.8rem;
    color: $color-text-secondary;
  }

  &__status {
    margin: 0 0 0.75rem;
    font-size: 0.85rem;
    font-weight: 500;
    color: $color-text-body;
  }

  &__action {
    display: inline-flex;
    align-self: flex-start;
    margin-top: auto;
    padding: 0.55rem 1.2rem;
    font-size: 0.875rem;
    text-decoration: none;

    @include button-primary;
  }
}
</style>
