<template>
  <div class="attempt-review">
    <h2 class="attempt-review__title">Розбір відповідей</h2>

    <div
      v-for="(answer, answerIndex) in props.answers"
      :key="answerIndex"
      :class="['attempt-review__answer', answer.isCorrect ? 'attempt-review__answer--correct' : 'attempt-review__answer--wrong']"
    >
      <div class="attempt-review__answer-header">
        <span :class="['attempt-review__answer-icon', answer.isCorrect ? 'attempt-review__answer-icon--correct' : 'attempt-review__answer-icon--wrong']">
          {{ answer.isCorrect ? '✓' : '✗' }}
        </span>
        <p class="attempt-review__answer-question">{{ answerIndex + 1 }}. {{ answer.questionText }}</p>
      </div>

      <div class="attempt-review__options">
        <div
          v-for="(option, optionIndex) in answer.options"
          :key="optionIndex"
          :class="[
            'attempt-review__option',
            optionIndex === answer.correctOptionIndex
              ? 'attempt-review__option--correct'
              : optionIndex === answer.selectedOptionIndex && !answer.isCorrect
                ? 'attempt-review__option--wrong'
                : 'attempt-review__option--neutral',
          ]"
        >
          <span class="attempt-review__option-letter">{{ OPTION_LETTERS[optionIndex] }}</span>
          <span :class="optionIndex === answer.selectedOptionIndex && !answer.isCorrect ? 'attempt-review__option-strikethrough' : ''">
            {{ option.text }}
          </span>
          <span v-if="optionIndex === answer.correctOptionIndex" class="attempt-review__option-tag">
            правильно
          </span>
        </div>
      </div>

      <p v-if="answer.selectedOptionIndex === null" class="attempt-review__no-answer">Без відповіді</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { AnswerDetail } from '~/api/generated/model'

interface AttemptAnswerReviewProps {
  readonly answers: ReadonlyArray<AnswerDetail>
}

const props = defineProps<AttemptAnswerReviewProps>()

const OPTION_LETTERS: ReadonlyArray<string> = ['А', 'Б', 'В', 'Г']
</script>

<style lang="scss" scoped>
.attempt-review {
  display: flex;
  flex-direction: column;
  gap: 1rem;

  &__title {
    margin: 0 0 0.25rem;
    font-size: 1.1rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: $color-text-primary;
  }

  &__answer {
    padding: 1.25rem;
    background: $color-surface;
    border: 2px solid transparent;
    border-radius: $radius-lg;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);

    &--correct { border-color: $color-success-border; }
    &--wrong   { border-color: $color-error-border; }
  }

  &__answer-header {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    margin-bottom: 0.875rem;
  }

  &__answer-icon {
    display: flex;
    flex-shrink: 0;
    justify-content: center;
    align-items: center;
    width: 1.4rem;
    height: 1.4rem;
    margin-top: 0.1rem;
    font-size: 0.72rem;
    font-weight: 700;
    border-radius: 50%;

    &--correct { color: $color-success-text; background: $color-success-subtle; }
    &--wrong   { color: $color-error-text; background: $color-error-subtle; }
  }

  &__answer-question {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 500;
    line-height: 1.5;
    color: $color-text-primary;
  }

  &__options {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding-left: 2.15rem;
  }

  &__option {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.4rem 0.75rem;
    font-size: 0.85rem;
    border-radius: $radius-sm;

    &--correct { font-weight: 500; color: $color-success-text; background: $color-success-bg; }
    &--wrong   { color: $color-error-text; background: $color-error-bg; }
    &--neutral { color: $color-text-muted; }
  }

  &__option-letter {
    display: flex;
    flex-shrink: 0;
    justify-content: center;
    align-items: center;
    width: 1.3rem;
    height: 1.3rem;
    font-size: 0.7rem;
    font-weight: 700;
    color: $color-text-body;
    background: $color-border;
    border-radius: 50%;

    .attempt-review__option--correct & { color: $color-success-text; background: $color-success-border; }
    .attempt-review__option--wrong &   { color: $color-error-text; background: $color-error-border; }
  }

  &__option-strikethrough {
    text-decoration: line-through;
    opacity: 0.7;
  }

  &__option-tag {
    margin-left: auto;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.03em;
    color: $color-success-text;
  }

  &__no-answer {
    margin: 0.75rem 0 0;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-warning-dark;
  }
}
</style>
