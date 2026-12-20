<template>
  <div class="quiz-nav">
    <div class="quiz-nav__row">
      <button v-if="props.canGoBack" :disabled="props.isDisabled" class="quiz-nav__previous" @click="emit('previous')">
        Назад
      </button>
      <div v-else />

      <button
        v-if="!props.isLastQuestion"
        :disabled="!props.canGoNext || props.isDisabled"
        class="quiz-nav__next"
        @click="emit('next')"
      >
        Далі
      </button>

      <div v-else class="quiz-nav__finish">
        <button
          v-if="props.unansweredQuestionCount > 0"
          type="button"
          :disabled="props.isDisabled"
          class="quiz-nav__unanswered-hint"
          @click="emit('showUnanswered')"
        >
          Без відповіді: {{ props.unansweredQuestionCount }}
        </button>

        <button :disabled="!props.canSubmit || props.isDisabled" class="quiz-nav__submit" @click="emit('submit')">
          {{ submitButtonLabel }}
        </button>
      </div>
    </div>

    <p v-if="props.hasSubmitFailed" class="quiz-nav__submit-error" role="alert">
      Не вдалося завершити тест.
      <button type="button" class="quiz-nav__retry" @click="emit('retry')">Спробувати знову</button>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface QuizNavProps {
  readonly canGoBack: boolean
  readonly canGoNext: boolean
  readonly isLastQuestion: boolean
  readonly canSubmit: boolean
  readonly unansweredQuestionCount: number
  readonly isSubmitting: boolean
  readonly hasSubmitFailed: boolean
  readonly isDisabled: boolean
}

const props = defineProps<QuizNavProps>()
const emit = defineEmits<{
  previous: []
  next: []
  submit: []
  retry: []
  showUnanswered: []
}>()

const submitButtonLabel = computed((): string => (props.isSubmitting ? 'Відправляємо…' : 'Завершити тест'))
</script>

<style lang="scss" scoped>
.quiz-nav {
  &__row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 1.75rem;
  }

  &__finish {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  &__unanswered-hint {
    padding: 0;
    font-family: $font-primary;
    font-size: 0.85rem;
    font-weight: 500;
    text-decoration: underline;
    color: $color-warning-dark;
    background: none;
    border: none;
    cursor: pointer;

    &:hover:not(:disabled) {
      opacity: 0.75;
    }

    &:disabled {
      cursor: not-allowed;
    }
  }

  &__previous {
    padding: 0.6rem 1.2rem;
    font-family: $font-primary;
    font-size: 0.875rem;
    font-weight: 500;
    color: $color-text-body;
    background: $color-surface;
    border: 1.5px solid $color-border;
    border-radius: $radius-md;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:hover:not(:disabled) {
      background: $color-surface-hover;
      border-color: $color-border-dark;
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__next {
    padding: 0.65rem 1.5rem;
    font-size: 0.9rem;

    @include button-primary;
  }

  &__submit {
    padding: 0.65rem 1.5rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 500;
    color: $color-surface;
    background: $color-success;
    border: none;
    border-radius: $radius-md;
    box-shadow: 0 4px 14px rgba(22, 163, 74, 0.3);
    cursor: pointer;
    transition: background 0.15s, transform 0.15s;

    &:hover:not(:disabled) {
      background: $color-success-text;
      transform: translateY(-1px);
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__submit-error {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: 0.75rem;
    margin: 1rem 0 0;
    font-size: 0.875rem;
    color: $color-error-text;
  }

  &__retry {
    padding: 0.45rem 1rem;
    font-size: 0.85rem;

    @include button-danger;
  }
}
</style>
