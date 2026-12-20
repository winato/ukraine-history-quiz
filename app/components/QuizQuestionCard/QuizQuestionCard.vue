<template>
  <div class="quiz-question-card">
    <div class="quiz-question-card__meta">
      <span :class="['quiz-question-card__difficulty', `quiz-question-card__difficulty--${props.question.difficulty}`]">
        {{ props.question.difficulty }}
      </span>
      <span class="quiz-question-card__category">{{ props.question.category }}</span>
    </div>

    <h2 :id="questionHeadingId" class="quiz-question-card__question">{{ props.question.text }}</h2>

    <div class="quiz-question-card__options" role="group" :aria-labelledby="questionHeadingId">
      <button
        v-for="option in options"
        :key="option.optionIndex"
        type="button"
        :class="['quiz-question-card__option', { 'quiz-question-card__option--selected': option.isSelected }]"
        :aria-pressed="option.isSelected"
        :disabled="props.isDisabled"
        @click="emit('select', option.optionIndex)"
      >
        <span class="quiz-question-card__option-letter">{{ option.letter }}</span>
        <span>{{ option.text }}</span>
      </button>
    </div>

    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { QuestionResponse } from '~/api/generated/model'

interface QuizQuestionCardProps {
  readonly question: QuestionResponse
  readonly selectedOptionIndex?: number
  readonly isDisabled?: boolean
}

interface QuizQuestionOption {
  readonly optionIndex: number
  readonly letter: string
  readonly text: string
  readonly isSelected: boolean
}

const OPTION_LETTERS: ReadonlyArray<string> = ['А', 'Б', 'В', 'Г']

const props = defineProps<QuizQuestionCardProps>()
const emit = defineEmits<{
  select: [optionIndex: number]
}>()

// Names the option group after the question, so a screen reader reads it before the options
const questionHeadingId = computed((): string => `quiz-question-${props.question.id}`)

const options = computed((): Array<QuizQuestionOption> =>
  props.question.options.map((option, optionIndex) => ({
    optionIndex,
    letter: OPTION_LETTERS[optionIndex] ?? '',
    text: option.text,
    isSelected: optionIndex === props.selectedOptionIndex,
  })),
)
</script>

<style lang="scss" scoped>
.quiz-question-card {
  padding: 2rem;
  background: $color-surface;
  border-radius: $radius-xl;
  box-shadow: $shadow-card;

  &__meta {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 1rem;
  }

  &__difficulty {
    padding: 0.2rem 0.6rem;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    border-radius: $radius-full;

    &--easy   { color: $color-success-text; background: $color-success-subtle; }
    &--medium { color: $color-warning-text; background: #fef9c3; }
    &--hard   { color: $color-error-text; background: $color-error-subtle; }
  }

  &__category {
    font-size: 0.8rem;
    font-weight: 300;
    color: $color-text-muted;
  }

  &__question {
    margin: 0 0 1.5rem;
    font-size: 1.05rem;
    font-weight: 500;
    line-height: 1.6;
    white-space: pre-line;
    color: $color-text-primary;
  }

  &__options {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  &__option {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 0.75rem 1rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 400;
    text-align: left;
    color: $color-text-body;
    background: $color-surface-hover;
    border: 1.5px solid $color-border;
    border-radius: 0.75rem;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s, color 0.15s;

    &:hover:not(:disabled) {
      background: $color-primary-subtle;
      border-color: $color-primary-focus;
    }

    &:disabled {
      cursor: not-allowed;
    }

    &--selected {
      font-weight: 500;
      color: $color-primary-dark;
      background: $color-primary-subtle;
      border-color: $color-primary;

      .quiz-question-card__option-letter {
        color: $color-surface;
        background: $color-primary;
      }
    }
  }

  &__option-letter {
    display: flex;
    flex-shrink: 0;
    justify-content: center;
    align-items: center;
    width: 1.6rem;
    height: 1.6rem;
    font-size: 0.75rem;
    font-weight: 700;
    color: $color-text-body;
    background: $color-border;
    border-radius: 50%;
    transition: background 0.15s, color 0.15s;
  }
}
</style>
