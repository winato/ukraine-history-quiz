<template>
  <div class="quiz-page">
    <div class="quiz-page__bg" />

    <AppHeader back-to="/dashboard" back-label="Режими">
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

      <AttemptHistoryList
        :attempts="testHistory"
        :is-loading="isLoading"
        :is-error="isError"
        :has-next-page="hasNextPage"
        :is-fetching-next-page="isFetchingNextPage"
        :is-fetch-next-page-error="isFetchNextPageError"
        :to-result-path="toResultPath"
        empty-title="Ще немає тестів"
        empty-hint="Пройдіть перший тест, щоб побачити результати тут."
        @load-more="loadNextHistoryPage"
        @delete-requested="openDialog"
      >
        <template #title="{ attempt }">{{ attempt.score }} / {{ attempt.totalQuestions }} правильно</template>
        <template #badge="{ attempt }">
          <AttemptModeBadge :mode="attempt.mode" />
        </template>
        <template #score="{ attempt }">
          <span :class="['quiz-page__score', `quiz-page__score--${toScoreLevel(attempt.percentage)}`]">
            {{ attempt.percentage }}%
          </span>
        </template>
      </AttemptHistoryList>
    </main>

    <ConfirmDialog
      :is-open="isDialogOpen"
      title="Видалити результат?"
      :message="dialogMessage"
      confirm-label="Видалити назавжди"
      :is-pending="isDeleting"
      :error-message="deleteErrorMessage"
      @confirm="confirmDelete"
      @cancel="closeDialog"
    />
  </div>
</template>

<script setup lang="ts">
import { useDeleteAttemptDialog } from '~/composables/useDeleteAttemptDialog'
import { useDeleteTestAttempt, useMistakesSummary, useTestHistory } from '~/composables/useQuiz'
import type { TestAttemptSummary } from '~/api/generated/model'
import { toScoreLevel } from '~/utils/score'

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

const { isDialogOpen, dialogMessage, deleteErrorMessage, openDialog, closeDialog, confirmDelete } =
  useDeleteAttemptDialog({
    deleteAttempt,
    describeAttempt: ({ score, totalQuestions }: TestAttemptSummary): string => `${score} / ${totalQuestions}`,
  })

const toResultPath = (attemptId: string): string => `/quiz/results/${attemptId}`

const loadNextHistoryPage = async (): Promise<void> => {
  // Failures surface through `isFetchNextPageError`, which shows the retry button
  await fetchNextPage()
}
</script>

<style lang="scss" scoped>
.quiz-page {
  @include page-shell;

  &__bg {
    @include page-glow;
  }

  &__header-label {
    @include header-label;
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

  &__score {
    padding: 0.3rem 0.85rem;
    font-size: 0.85rem;
    font-weight: 700;
    border-radius: $radius-full;

    // `-text` shades: it is small text on a tinted background, which the base shades fail (WCAG AA)
    &--high {
      color: $color-success-text;
      background: $color-success-bg;
    }

    &--mid {
      color: $color-warning-text;
      background: $color-warning-bg;
    }

    &--low {
      color: $color-error-text;
      background: $color-error-bg;
    }
  }
}
</style>
