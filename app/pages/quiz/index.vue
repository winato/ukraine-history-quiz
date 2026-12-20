<template>
  <div class="dashboard">
    <div class="dashboard__bg" />

    <AppHeader>
      <template #left>
        <AppLogo />
      </template>
      <template #right>
        <div class="dashboard__user">
          <span class="dashboard__email">{{ session?.user?.email }}</span>
          <button class="dashboard__signout" @click="handleSignOut">Вийти</button>
        </div>
      </template>
    </AppHeader>

    <main class="dashboard__main">
      <div class="dashboard__toolbar">
        <h2 class="dashboard__section-title">Ваша історія тестів</h2>
        <div class="dashboard__actions">
          <MistakesPracticeButton
            :mistake-count="mistakesSummary?.count"
            :has-load-failed="hasMistakesSummaryFailed"
          />
          <NuxtLink to="/exam" class="dashboard__btn-secondary">Повний тест НМТ</NuxtLink>
          <NuxtLink to="/quiz/take" class="dashboard__btn-primary">Швидкий квіз</NuxtLink>
        </div>
      </div>

      <div v-if="isLoading" class="dashboard__skeletons">
        <div v-for="skeletonIndex in 3" :key="skeletonIndex" class="dashboard__skeleton" />
      </div>

      <div v-else-if="hasHistoryLoadFailed" class="dashboard__error">
        Не вдалося завантажити історію. Спробуйте оновити сторінку.
      </div>

      <div v-else-if="!testHistory || testHistory.length === 0" class="dashboard__empty">
        <p class="dashboard__empty-title">Ще немає тестів</p>
        <p class="dashboard__empty-hint">Пройдіть перший тест, щоб побачити результати тут.</p>
      </div>

      <div v-else class="dashboard__list">
        <div v-for="attempt in testHistory" :key="attempt.id" class="dashboard__attempt-item">
          <NuxtLink :to="`/quiz/results/${attempt.id}`" class="dashboard__attempt">
            <div>
              <p class="dashboard__attempt-score">
                {{ attempt.score }} / {{ attempt.totalQuestions }} правильно
              </p>
              <p class="dashboard__attempt-meta">
                <span class="dashboard__attempt-date">{{ formatDate(attempt.completedAt) }}</span>
                <AttemptModeBadge :mode="attempt.mode" />
                <AttemptFinishInfo
                  :finish-reason="attempt.finishReason"
                  :started-at="attempt.startedAt"
                  :completed-at="attempt.completedAt"
                />
              </p>
            </div>
            <span :class="['dashboard__badge', scoreColorClass(attempt.percentage)]">
              {{ attempt.percentage }}%
            </span>
          </NuxtLink>
          <button
            type="button"
            class="dashboard__delete"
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

definePageMeta({ middleware: 'auth', title: 'Мої результати' })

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
const { signOut, data: session } = useAuth()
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

const handleSignOut = async (): Promise<void> => {
  await signOut({ callbackUrl: '/login' })
}

const scoreColorClass = (percentage: number): string => `score--${toScoreLevel(percentage)}`
</script>

<style lang="scss" scoped>
.dashboard {
  @include page-shell;

  &__bg {
    @include page-glow;
  }

  &__user {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  &__email {
    font-size: 0.85rem;
    color: $color-text-secondary;
  }

  &__signout {
    padding: 0.4rem 0.9rem;
    font-family: $font-primary;
    font-size: 0.85rem;
    font-weight: 500;
    color: $color-text-body;
    background: $color-surface;
    border: 1.5px solid $color-border;
    border-radius: $radius-sm;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:hover {
      background: $color-surface-hover;
      border-color: $color-border-dark;
    }
  }

  &__main {
    position: relative;
    max-width: 900px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem;
  }

  &__toolbar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 1.5rem;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: flex-start;
    gap: 0.75rem;
  }

  &__section-title {
    margin: 0;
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
    transition: background 0.15s;

    &:hover {
      background: $color-primary-subtle;
    }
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
