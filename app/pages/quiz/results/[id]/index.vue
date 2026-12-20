<template>
  <div class="results">
    <div class="results__bg" />

    <AppHeader max-width="680px">
      <template #left>
        <NuxtLink v-if="!isGuest" to="/quiz" class="results__back">← Всі тести</NuxtLink>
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

      <GuestRegisterPrompt
        v-else-if="isResultExpired"
        title="Результат більше недоступний"
        text="Результати без реєстрації зберігаються 7 днів. Зареєструйтесь, щоб зберігати результати і бачити прогрес."
        callback-path="/quiz"
      />

      <div v-else-if="isError" class="results__error">
        Не вдалося завантажити результати. Поверніться назад і спробуйте знову.
      </div>

      <div v-else-if="attemptDetail">
        <GuestRegisterPrompt
          v-if="isGuest"
          title="Зареєструйтесь, щоб зберегти результат і бачити прогрес"
          text="Після реєстрації цей результат з'явиться в історії ваших тестів."
          :callback-path="resultPath"
        />

        <div class="results__summary">
          <p class="results__summary-label">Ваш результат</p>
          <p :class="['results__score', scoreColorClass]">
            {{ attemptDetail.percentage }}%
          </p>
          <p class="results__summary-detail">
            {{ attemptDetail.score }} із {{ attemptDetail.totalQuestions }} правильно
            <AttemptModeBadge :mode="attemptDetail.mode" />
          </p>
          <p v-if="mistakesProgressText" class="results__mistakes-progress">{{ mistakesProgressText }}</p>
          <p v-if="isTimedOut" class="results__timeout-note">
            Час вийшов: зараховано лише відповіді, збережені до завершення часу
          </p>
          <p class="results__summary-date">{{ formatDate(attemptDetail.completedAt) }}</p>

          <div v-if="!isGuest" class="results__summary-actions">
            <NuxtLink v-if="hasMistakesLeft" to="/quiz/take?mode=mistakes" class="results__btn-primary">
              Ще раз помилки
            </NuxtLink>
            <NuxtLink to="/quiz/take" :class="hasMistakesLeft ? 'results__btn-secondary' : 'results__btn-primary'">
              Пройти знову
            </NuxtLink>
            <NuxtLink to="/quiz" class="results__btn-secondary">Всі тести</NuxtLink>
          </div>
        </div>

        <AttemptAnswerReview :answers="attemptDetail.answers" />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useMistakesSummary, useTestAttemptDetail } from '~/composables/useQuiz'
import { isApiError } from '~/utils/api-error'
import { formatDate, toScoreLevel } from '~/utils/quiz'

definePageMeta({ middleware: 'auth-or-guest', title: 'Результат тесту' })

const route = useRoute()
const attemptId = route.params.id as string

const { status } = useAuth()
const { data: attemptDetail, isLoading, isError, error } = useTestAttemptDetail(attemptId)

const isGuest = computed((): boolean => status.value === 'unauthenticated')
// User-only endpoint; a guest has no mistakes mode anyway
const { data: mistakesSummary } = useMistakesSummary(() => !isGuest.value)
const resultPath = `/quiz/results/${attemptId}`
// Guest results are deleted after 7 days; the server answers 404 for those (and for foreign attempts)
const isResultExpired = computed(
  (): boolean => isGuest.value && isError.value && isApiError(error.value, 'ATTEMPT_NOT_FOUND'),
)

const isTimedOut = computed((): boolean => attemptDetail.value?.finishReason === 'timeout')

const remainingMistakeCount = computed((): number | undefined => mistakesSummary.value?.count)
const hasMistakesLeft = computed((): boolean => (remainingMistakeCount.value ?? 0) > 0)

// Every question in a mistakes attempt was a mistake, so each correct answer took one off the list. The
// remaining count is today's, so for an older attempt it also reflects what happened since
const mistakesProgressText = computed((): string | null => {
  if (attemptDetail.value?.mode !== 'mistakes' || remainingMistakeCount.value === undefined) return null
  return `Виправлено ${attemptDetail.value.score}, залишилось ${remainingMistakeCount.value}`
})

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

  &__mistakes-progress {
    margin: 0 0 0.25rem;
    font-size: 0.9rem;
    font-weight: 500;
    color: $color-text-body;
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
}
</style>
