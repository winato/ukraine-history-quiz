<template>
  <div class="results">
    <div class="results__bg" />

    <AppHeader max-width="680px">
      <template #left>
        <NuxtLink to="/quiz" class="results__back">← Всі тести</NuxtLink>
      </template>
      <template #right>
        <span class="results__header-label">Результати тесту</span>
      </template>
    </AppHeader>

    <main class="results__main">
      <div v-if="isLoading" class="results__skeletons">
        <div class="results__skeleton results__skeleton--summary" />
        <div
          v-for="questionIndex in 5"
          :key="questionIndex"
          class="results__skeleton results__skeleton--answer"
        />
      </div>

      <div v-else-if="isError" class="results__error">
        Не вдалося завантажити результати. Поверніться назад і спробуйте знову.
      </div>

      <div v-else-if="attemptDetail">
        <div class="results__summary">
          <p class="results__summary-label">Ваш результат</p>
          <p :class="['results__score', scoreColorClass]">
            {{ attemptDetail.percentage }}%
          </p>
          <p class="results__summary-detail">
            {{ attemptDetail.score }} із {{ attemptDetail.totalQuestions }} правильно
          </p>
          <p v-if="isTimedOut" class="results__timeout-note">
            Час вийшов: зараховано лише відповіді, збережені до завершення часу
          </p>
          <p class="results__summary-date">{{ formatDate(attemptDetail.completedAt) }}</p>

          <div class="results__summary-actions">
            <NuxtLink to="/quiz/take" class="results__btn-primary">Пройти знову</NuxtLink>
            <NuxtLink to="/quiz" class="results__btn-secondary">Всі тести</NuxtLink>
          </div>
        </div>

        <div class="results__review">
          <h2 class="results__review-title">Розбір відповідей</h2>

          <div
            v-for="(answer, answerIndex) in attemptDetail.answers"
            :key="answerIndex"
            :class="['results__answer', answer.isCorrect ? 'results__answer--correct' : 'results__answer--wrong']"
          >
            <div class="results__answer-header">
              <span :class="['results__answer-icon', answer.isCorrect ? 'results__answer-icon--correct' : 'results__answer-icon--wrong']">
                {{ answer.isCorrect ? '✓' : '✗' }}
              </span>
              <p class="results__answer-question">{{ answerIndex + 1 }}. {{ answer.questionText }}</p>
            </div>

            <div class="results__options">
              <div
                v-for="(option, optionIndex) in answer.options"
                :key="optionIndex"
                :class="[
                  'results__option',
                  optionIndex === answer.correctOptionIndex
                    ? 'results__option--correct'
                    : optionIndex === answer.selectedOptionIndex && !answer.isCorrect
                      ? 'results__option--wrong'
                      : 'results__option--neutral',
                ]"
              >
                <span class="results__option-letter">{{ ['А', 'Б', 'В', 'Г'][optionIndex] }}</span>
                <span :class="optionIndex === answer.selectedOptionIndex && !answer.isCorrect ? 'results__option-strikethrough' : ''">
                  {{ option.text }}
                </span>
                <span v-if="optionIndex === answer.correctOptionIndex" class="results__option-tag">
                  правильно
                </span>
              </div>
            </div>

            <p v-if="answer.selectedOptionIndex === null" class="results__no-answer">Без відповіді</p>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useTestAttemptDetail } from '~/composables/useQuiz'
import { formatDate, toScoreLevel } from '~/utils/quiz'

definePageMeta({ middleware: 'auth', title: 'Результат тесту' })

const route = useRoute()
const attemptId = route.params.id as string

const { data: attemptDetail, isLoading, isError } = useTestAttemptDetail(attemptId)

const isTimedOut = computed((): boolean => attemptDetail.value?.finishReason === 'timeout')

const scoreColorClass = computed((): string =>
  attemptDetail.value ? `results__score--${toScoreLevel(attemptDetail.value.percentage)}` : '',
)
</script>

<style lang="scss" scoped>
.results {
  @include page-shell;

  &__bg {
    @include page-glow;
  }

  &__back {
    font-size: 0.875rem;
    font-weight: 500;
    text-decoration: none;
    color: $color-primary;
    transition: opacity 0.15s;

    &:hover {
      opacity: 0.75;
    }
  }

  &__header-label {
    font-size: 0.85rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__main {
    position: relative;
    max-width: 680px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
  }

  &__skeletons {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  &__skeleton {
    border-radius: $radius-xl;

    @include skeleton;

    &--summary { height: 10rem; }
    &--answer  { height: 6rem; }
  }

  &__error {
    @include load-error;
  }

  &__summary {
    margin-bottom: 2rem;
    padding: 2.5rem;
    text-align: center;
    background: $color-surface;
    border-radius: $radius-xl;
    box-shadow: $shadow-card;
  }

  &__summary-label {
    margin: 0 0 0.5rem;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: $color-text-muted;
  }

  &__score {
    margin: 0 0 0.5rem;
    font-size: 4.5rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;

    &--high { color: $color-success; }
    // Large text needs 3:1; the base warning shade is 2.9:1 on white
    &--mid  { color: $color-warning-text; }
    &--low  { color: $color-error; }
  }

  &__summary-detail {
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

  &__summary-date {
    margin: 0 0 1.75rem;
    font-size: 0.8rem;
    font-weight: 300;
    color: $color-text-muted;
  }

  &__summary-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
  }

  &__btn-primary {
    display: inline-flex;
    align-items: center;
    padding: 0.65rem 1.4rem;
    font-size: 0.9rem;
    text-decoration: none;

    @include button-primary;
  }

  &__btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: 0.65rem 1.4rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 500;
    text-decoration: none;
    color: $color-primary;
    background: $color-surface;
    border: 1.5px solid $color-primary-border;
    border-radius: $radius-md;
    transition: background 0.15s, transform 0.15s;

    &:hover {
      background: $color-primary-subtle;
      transform: translateY(-1px);
    }
  }

  &__review {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  &__review-title {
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

    .results__option--correct & { color: $color-success-text; background: $color-success-border; }
    .results__option--wrong &   { color: $color-error-text; background: $color-error-border; }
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
