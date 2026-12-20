<template>
  <div class="exam-task-controls">
    <p v-if="props.hasSubmitFailed" class="exam-task-controls__error" role="alert">
      Не вдалося відправити відповіді. Вони збережені, спробуйте ще раз.
      <button type="button" class="exam-task-controls__retry" @click="emit('retry')">Спробувати знову</button>
    </p>
    <div class="exam-task-controls__row">
      <button
        type="button"
        class="exam-task-controls__btn-secondary"
        :disabled="!props.canGoBack || props.isDisabled"
        @click="emit('previous')"
      >
        ← Попереднє
      </button>
      <button
        type="button"
        class="exam-task-controls__btn-secondary"
        :disabled="!props.canGoNext || props.isDisabled"
        @click="emit('next')"
      >
        Наступне →
      </button>
      <button
        type="button"
        class="exam-task-controls__btn-primary"
        :disabled="props.isDisabled"
        @click="emit('finish')"
      >
        {{ props.isSubmitting ? 'Відправляємо…' : 'Завершити тест' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
interface ExamTaskControlsProps {
  readonly canGoBack: boolean
  readonly canGoNext: boolean
  readonly isSubmitting: boolean
  readonly hasSubmitFailed: boolean
  readonly isDisabled: boolean
}

const props = defineProps<ExamTaskControlsProps>()
const emit = defineEmits<{
  previous: []
  next: []
  finish: []
  retry: []
}>()
</script>

<style lang="scss" scoped>
.exam-task-controls {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-top: 1.25rem;
  border-top: 1px solid $color-border;

  &__error {
    margin: 0;

    @include alert-error;
  }

  &__retry {
    margin-left: 0.5rem;
    padding: 0;
    font-family: $font-primary;
    font-size: inherit;
    font-weight: 500;
    text-decoration: underline;
    color: inherit;
    background: none;
    border: none;
    cursor: pointer;
  }

  &__row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  &__btn-secondary {
    padding: 0.6rem 1.1rem;
    font-family: $font-primary;
    font-size: 0.875rem;
    font-weight: 500;
    color: $color-text-body;
    background: $color-surface;
    border: 1.5px solid $color-border;
    border-radius: $radius-md;
    cursor: pointer;

    &:hover:not(:disabled) {
      border-color: $color-border-dark;
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__btn-primary {
    margin-left: auto;
    padding: 0.6rem 1.3rem;
    font-size: 0.875rem;

    @include button-primary;
  }
}
</style>
