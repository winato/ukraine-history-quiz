<template>
  <div class="quiz-page">
    <div class="quiz-page__bg" />

    <AppHeader>
      <template #left>
        <NuxtLink to="/dashboard" class="quiz-page__back">← Режими</NuxtLink>
      </template>
      <template #right>
        <span class="quiz-page__header-label">Швидкий квіз</span>
      </template>
    </AppHeader>

    <main class="quiz-page__main">
      <h1 class="quiz-page__title">Швидкий квіз з історії України</h1>
      <p class="quiz-page__intro">
        10 випадкових питань з НМТ за 10 хвилин. Таймер не зупиняється: коли час вийде, квіз завершиться з
        відповідями, які ви встигли дати.
      </p>
      <div class="quiz-page__actions">
        <NuxtLink to="/quiz/take" class="quiz-page__btn-primary">Почати квіз</NuxtLink>
        <MistakesPracticeButton
          :mistake-count="mistakesSummary?.count"
          :has-load-failed="hasMistakesSummaryFailed"
        />
      </div>

      <h2 class="quiz-page__section-title">Ваші результати</h2>

      <div v-if="isLoading" class="quiz-page__skeletons">
        <div v-for="skeletonIndex in 3" :key="skeletonIndex" class="quiz-page__skeleton" />
      </div>

      <div v-else-if="hasHistoryLoadFailed" class="quiz-page__error">
        Не вдалося завантажити історію. Спробуйте оновити сторінку.
      </div>

      <div v-else-if="!testHistory || testHistory.length === 0" class="quiz-page__empty">
        <p class="quiz-page__empty-title">Ще немає тестів</p>
        <p class="quiz-page__empty-hint">Пройдіть перший тест, щоб побачити результати тут.</p>
      </div>

      <div v-else class="quiz-page__list">
        <div v-for="attempt in testHistory" :key="attempt.id" class="quiz-page__attempt-item">
          <NuxtLink :to="`/quiz/results/${attempt.id}`" class="quiz-page__attempt">
            <div>
              <p class="quiz-page__attempt-score">
                {{ attempt.score }} / {{ attempt.totalQuestions }} правильно
              </p>
              <p class="quiz-page__attempt-meta">
                <span class="quiz-page__attempt-date">{{ formatDate(attempt.completedAt) }}</span>
                <AttemptModeBadge :mode="attempt.mode" />
                <AttemptFinishInfo
                  :finish-reason="attempt.finishReason"
                  :started-at="attempt.startedAt"
                  :completed-at="attempt.completedAt"
                />
              </p>
            </div>
            <span :class="['quiz-page__badge', scoreColorClass(attempt.percentage)]">
              {{ attempt.percentage }}%
            </span>
          </NuxtLink>
          <button
            type="button"
            class="quiz-page__delete"
            :aria-label="`Видалити результат від ${formatDate(attempt.completedAt)}`"
            @click="openDeleteDialog(attempt)"
          >
            Видалити
          </button>
        </div>
        <HistoryLoadMore
          :has-next-page="hasNextPage"
          :is-fetching-next-page="isFetchingNextPage"
          :has-fetch-failed="isFetchNextPageError"
          @load-more="loadNextHistoryPage"
        />
      </div>
    </main>

    <ConfirmDialog
      :is-open="attemptPendingDelete !== null"
      title="Видалити результат?"
      :message="deleteDialogMessage"
      confirm-label="Видалити назавжди"
      :is-pending="isDeleting"
      :error-message="deleteErrorMessage"
      @confirm="confirmDelete"
      @cancel="closeDeleteDialog"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDeleteTestAttempt, useMistakesSummary, useTestHistory } from '~/composables/useQuiz'
import type { TestAttemptSummary } from '~/api/generated/model'
import { formatDate, toScoreLevel } from '~/utils/quiz'

definePageMeta({ middleware: 'auth', title: 'Швидкий квіз' })

const {
  data: testHistory,
  isLoading,
  isError,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  fetchNextPage,
} = useTestHistory()
const { data: mistakesSummary, isError: hasMistakesSummaryFailed } = useMistakesSummary()
const { mutateAsync: deleteAttempt, isPending: isDeleting } = useDeleteTestAttempt()

// A failed next page or background refetch also sets `isError`; the loaded attempts stay on screen then
const hasHistoryLoadFailed = computed((): boolean => isError.value && testHistory.value === undefined)

const attemptPendingDelete = ref<TestAttemptSummary | null>(null)
const deleteErrorMessage = ref<string | undefined>(undefined)

const deleteDialogMessage = computed((): string => {
  const attempt = attemptPendingDelete.value
  if (!attempt) return ''
  return `Результат ${attempt.score} / ${attempt.totalQuestions} від ${formatDate(attempt.completedAt)} буде видалено назавжди. Цю дію неможливо скасувати.`
})

const openDeleteDialog = (attempt: TestAttemptSummary): void => {
  deleteErrorMessage.value = undefined
  attemptPendingDelete.value = attempt
}

const closeDeleteDialog = (): void => {
  attemptPendingDelete.value = null
}

const confirmDelete = async (): Promise<void> => {
  const attempt = attemptPendingDelete.value
  if (!attempt) return

  try {
    await deleteAttempt({ id: attempt.id })
    closeDeleteDialog()
  } catch {
    deleteErrorMessage.value = 'Не вдалося видалити результат. Спробуйте ще раз.'
  }
}

const loadNextHistoryPage = async (): Promise<void> => {
  // Failures surface through `isFetchNextPageError`, which shows the retry button
  await fetchNextPage()
}

const scoreColorClass = (percentage: number): string => `score--${toScoreLevel(percentage)}`
</script>

<style lang="scss" scoped>
.quiz-page {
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
    max-width: 900px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem;
  }

  &__title {
    margin: 0 0 0.5rem;
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: $color-text-primary;
  }

  &__intro {
    max-width: 40rem;
    margin: 0 0 1.25rem;
    font-size: 0.95rem;
    line-height: 1.6;
    color: $color-text-body;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.75rem;
    margin-bottom: 2.5rem;
  }

  &__section-title {
    margin: 0 0 1rem;
    font-size: 1.25rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: $color-text-primary;
  }

  &__btn-primary {
    display: inline-flex;
    align-items: center;
    padding: 0.65rem 1.4rem;
    font-size: 0.9rem;
    text-decoration: none;

    @include button-primary;
  }

  &__skeletons {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  &__skeleton {
    height: 5rem;
    border-radius: $radius-lg;

    @include skeleton;
  }

  &__error {
    @include load-error;
  }

  &__empty {
    padding: 3rem;
    text-align: center;
    background: $color-surface;
    border: 2px dashed $color-border;
    border-radius: $radius-xl;
  }

  &__empty-title {
    margin: 0 0 0.5rem;
    font-size: 1.1rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__empty-hint {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 300;
    color: $color-text-muted;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  &__attempt-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding-right: 1rem;
    background: $color-surface;
    border-radius: $radius-lg;
    box-shadow: $shadow-sm;
    transition: box-shadow 0.15s, transform 0.15s;

    &:hover {
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.09);
      transform: translateY(-1px);
    }
  }

  &__attempt {
    display: flex;
    flex: 1;
    justify-content: space-between;
    align-items: center;
    padding: 1.25rem 0.5rem 1.25rem 1.5rem;
    text-decoration: none;
  }

  &__delete {
    padding: 0.4rem 0.75rem;
    font-family: $font-primary;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-error;
    background: transparent;
    border: 1.5px solid transparent;
    border-radius: $radius-sm;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:hover,
    &:focus-visible {
      background: $color-error-bg;
      border-color: $color-error-border;
    }
  }

  &__attempt-score {
    margin: 0 0 0.25rem;
    font-size: 0.95rem;
    font-weight: 500;
    color: $color-text-primary;
  }

  &__attempt-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
  }

  &__attempt-date {
    font-size: 0.8rem;
    font-weight: 300;
    color: $color-text-muted;
  }

  &__badge {
    padding: 0.3rem 0.85rem;
    font-size: 0.85rem;
    font-weight: 700;
    border-radius: $radius-full;

    // `-text` shades: the badge is small text on a tinted background, which the base shades fail (WCAG AA)
    &.score--high {
      color: $color-success-text;
      background: $color-success-bg;
    }

    &.score--mid {
      color: $color-warning-text;
      background: $color-warning-bg;
    }

    &.score--low {
      color: $color-error-text;
      background: $color-error-bg;
    }
  }
}
</style>
