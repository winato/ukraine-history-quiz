<template>
  <div class="quiz-nav">
    <div class="quiz-nav__row">
      <AppButton
        v-if="props.canGoBack"
        variant="neutral"
        :is-disabled="props.isDisabled"
        class="quiz-nav__previous"
        @click="emit('previous')"
      >
        Назад
      </AppButton>
      <div v-else />

      <AppButton
        v-if="!props.isLastQuestion"
        :is-disabled="!props.canGoNext || props.isDisabled"
        class="quiz-nav__next"
        @click="emit('next')"
      >
        Далі
      </AppButton>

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

        <AppButton
          variant="success"
          :is-disabled="!props.canSubmit || props.isDisabled"
          class="quiz-nav__submit"
          @click="emit('submit')"
        >
          {{ submitButtonLabel }}
        </AppButton>
      </div>
    </div>

    <p v-if="props.hasSubmitFailed" class="quiz-nav__submit-error" role="alert">
      Не вдалося завершити тест.
      <RetryButton class="quiz-nav__retry" @click="emit('retry')" />
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { QuizNavEmits, QuizNavProps } from './QuizNav.types'

const props = defineProps<QuizNavProps>()
const emit = defineEmits<QuizNavEmits>()

const submitButtonLabel = computed((): string => (props.isSubmitting ? 'Відправляємо…' : 'Завершити тест'))
</script>

<style lang="scss" scoped>
.quiz-nav {
  &__row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 1.75rem;

    @media (max-width: 480px) {
      flex-wrap: wrap;
      align-items: flex-end;
      // Any wider column gap would break the submit label into two lines at 360px
      gap: 0.75rem 0.25rem;
    }
  }

  &__finish {
    display: flex;
    align-items: center;
    gap: 1rem;

    // The hint and the button don't fit beside "Назад" on phones: the hint moves above the button, and on the
    // narrowest screens, where less than the basis is left, the whole group moves below "Назад"
    @media (max-width: 480px) {
      flex: 1 1 9rem;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 0.75rem 1rem;
    }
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
}
</style>
