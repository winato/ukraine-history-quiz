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
          <p :class="['results__score', scoreColorClass(attemptDetail.percentage)]">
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
import { formatDate } from '~/utils/quiz'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const attemptId = route.params.id as string

const { data: attemptDetail, isLoading, isError } = useTestAttemptDetail(attemptId)

const isTimedOut = computed((): boolean => attemptDetail.value?.finishReason === 'timeout')

const scoreColorClass = (percentage: number): string => {
  if (percentage >= 80) return 'results__score--high'
  if (percentage >= 50) return 'results__score--mid'
  return 'results__score--low'
}
</script>

<style lang="scss" scoped>
.results {
  position: relative;
  min-height: 100vh;
  background: linear-gradient(135deg, #eff6ff 0%, #fefce8 50%, #eff6ff 100%);

  &__bg {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 20% 50%, rgba(59, 130, 246, 0.07) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(234, 179, 8, 0.08) 0%, transparent 50%);
    pointer-events: none;
  }

  &__back {
    font-size: 0.875rem;
    font-weight: 500;
    color: #1d4ed8;
    text-decoration: none;
    transition: opacity 0.15s;

    &:hover {
      opacity: 0.75;
    }
  }

  &__header-label {
    font-size: 0.85rem;
    font-weight: 500;
    color: #6b7280;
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
    border-radius: 1.25rem;
    background: rgba(229, 231, 235, 0.7);
    animation: pulse 1.5s ease-in-out infinite;

    &--summary { height: 10rem; }
    &--answer  { height: 6rem; }
  }

  &__error {
    padding: 1.5rem;
    font-size: 0.9rem;
    text-align: center;
    color: #dc2626;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 0.875rem;
  }

  &__summary {
    padding: 2.5rem;
    text-align: center;
    background: #fff;
    border-radius: 1.25rem;
    box-shadow: 0 4px 24px rgba(0, 0, 0, 0.07);
    margin-bottom: 2rem;
  }

  &__summary-label {
    margin: 0 0 0.5rem;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #9ca3af;
  }

  &__score {
    margin: 0 0 0.5rem;
    font-size: 4.5rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;

    &--high { color: #16a34a; }
    &--mid  { color: #ca8a04; }
    &--low  { color: #dc2626; }
  }

  &__summary-detail {
    margin: 0 0 0.25rem;
    font-size: 0.95rem;
    color: #6b7280;
  }

  &__timeout-note {
    margin: 0 0 0.25rem;
    font-size: 0.85rem;
    font-weight: 500;
    color: #b45309;
  }

  &__summary-date {
    margin: 0 0 1.75rem;
    font-size: 0.8rem;
    font-weight: 300;
    color: #9ca3af;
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
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.9rem;
    font-weight: 500;
    text-decoration: none;
    color: #fff;
    background: #1d4ed8;
    border-radius: 0.6rem;
    box-shadow: 0 4px 14px rgba(29, 78, 216, 0.3);
    transition: background 0.15s, transform 0.15s, box-shadow 0.15s;

    &:hover {
      background: #1e40af;
      box-shadow: 0 6px 18px rgba(29, 78, 216, 0.4);
      transform: translateY(-1px);
    }
  }

  &__btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: 0.65rem 1.4rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.9rem;
    font-weight: 500;
    text-decoration: none;
    color: #1d4ed8;
    background: #fff;
    border: 1.5px solid #bfdbfe;
    border-radius: 0.6rem;
    transition: background 0.15s, transform 0.15s;

    &:hover {
      background: #eff6ff;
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
    color: #111827;
  }

  &__answer {
    padding: 1.25rem;
    background: #fff;
    border: 2px solid transparent;
    border-radius: 0.875rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);

    &--correct { border-color: #bbf7d0; }
    &--wrong   { border-color: #fecaca; }
  }

  &__answer-header {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    margin-bottom: 0.875rem;
  }

  &__answer-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1.4rem;
    height: 1.4rem;
    margin-top: 0.1rem;
    font-size: 0.72rem;
    font-weight: 700;
    border-radius: 50%;

    &--correct { background: #dcfce7; color: #15803d; }
    &--wrong   { background: #fee2e2; color: #b91c1c; }
  }

  &__answer-question {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 500;
    line-height: 1.5;
    color: #111827;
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
    border-radius: 0.5rem;

    &--correct { background: #f0fdf4; color: #15803d; font-weight: 500; }
    &--wrong   { background: #fef2f2; color: #b91c1c; }
    &--neutral { color: #9ca3af; }
  }

  &__option-letter {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1.3rem;
    height: 1.3rem;
    font-size: 0.7rem;
    font-weight: 700;
    color: #374151;
    background: #e5e7eb;
    border-radius: 50%;

    .results__option--correct & { background: #bbf7d0; color: #15803d; }
    .results__option--wrong &   { background: #fecaca; color: #b91c1c; }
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
    color: #16a34a;
  }

  &__no-answer {
    margin: 0.75rem 0 0;
    font-size: 0.8rem;
    font-weight: 500;
    color: #b45309;
  }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
</style>
