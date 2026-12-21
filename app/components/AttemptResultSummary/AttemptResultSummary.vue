<template>
  <section class="attempt-result-summary" :aria-labelledby="scoreId">
    <p class="attempt-result-summary__label">{{ props.label }}</p>
    <h1 :id="scoreId" :class="['attempt-result-summary__score', `attempt-result-summary__score--${props.scoreLevel}`]">
      {{ props.scoreText }}
    </h1>
    <p class="attempt-result-summary__detail"><slot name="detail" /></p>
    <slot name="progress" />
    <p v-if="isTimedOut" class="attempt-result-summary__timeout-note">
      Час вийшов: зараховано відповіді, збережені до завершення часу
    </p>
    <!-- The server formats the date in its own time zone; the browser corrects it on hydration -->
    <p class="attempt-result-summary__date" data-allow-mismatch="text">{{ formatDate(props.completedAt) }}</p>

    <slot />

    <div v-if="$slots.actions" class="attempt-result-summary__actions">
      <slot name="actions" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import { formatDate } from '~/utils/format'
import type { AttemptResultSummaryProps } from './AttemptResultSummary.types'

const props = defineProps<AttemptResultSummaryProps>()
defineSlots<{
  detail: () => unknown
  progress?: () => unknown
  default?: () => unknown
  actions?: () => unknown
}>()

const scoreId = useId()

const isTimedOut = computed((): boolean => props.finishReason === 'timeout')
</script>

<style lang="scss" scoped>
.attempt-result-summary {
  margin-bottom: 2rem;
  padding: 2.5rem;
  text-align: center;
  background: $color-surface;
  border-radius: $radius-xl;
  box-shadow: $shadow-card;

  &__label {
    margin: 0 0 0.5rem;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: $color-text-muted;
  }

  &__score {
    margin: 0 0 0.5rem;
    font-size: 4rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;

    &--high {
      color: $color-success;
    }

    // Large text needs 3:1; the base warning shade is 2.9:1 on white
    &--mid {
      color: $color-warning-text;
    }

    &--low {
      color: $color-error;
    }
  }

  &__detail {
    margin: 0 0 0.25rem;
    font-size: 0.95rem;
    color: $color-text-secondary;
  }

  &__timeout-note {
    margin: 0 0 0.25rem;
    font-size: 0.85rem;
    font-weight: 500;
    color: $color-warning-dark;
  }

  &__date {
    margin: 0 0 1.75rem;
    font-size: 0.8rem;
    font-weight: 300;
    color: $color-text-muted;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
  }
}
</style>
