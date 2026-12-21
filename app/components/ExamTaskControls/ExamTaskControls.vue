<template>
  <div class="exam-task-controls">
    <p v-if="props.hasSubmitFailed" class="exam-task-controls__error" role="alert">
      Не вдалося відправити відповіді. Вони збережені, спробуйте ще раз.
      <RetryButton @click="emit('retry')" />
    </p>
    <div class="exam-task-controls__row">
      <AppButton
        variant="neutral"
        :is-disabled="!props.canGoBack || props.isDisabled"
        @click="emit('previous')"
      >
        ← Попереднє
      </AppButton>
      <AppButton
        variant="neutral"
        :is-disabled="!props.canGoNext || props.isDisabled"
        @click="emit('next')"
      >
        Наступне →
      </AppButton>
      <AppButton
        class="exam-task-controls__finish"
        :is-disabled="props.isDisabled"
        @click="emit('finish')"
      >
        {{ props.isSubmitting ? 'Відправляємо…' : 'Завершити тест' }}
      </AppButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ExamTaskControlsEmits, ExamTaskControlsProps } from './ExamTaskControls.types'

const props = defineProps<ExamTaskControlsProps>()
const emit = defineEmits<ExamTaskControlsEmits>()
</script>

<style lang="scss" scoped>
.exam-task-controls {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 1.25rem;
  border-top: 1px solid $color-border;

  &__error {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    margin: 0;
    padding: 0.65rem 0.875rem;
    font-size: 0.875rem;
    border-radius: $radius-md;

    @include alert-error;
  }

  &__row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  &__finish {
    margin-left: auto;
  }
}
</style>
