<template>
  <div class="exam-dashboard">
    <div class="exam-dashboard__bg" />

    <AppHeader>
      <template #left>
        <NuxtLink to="/dashboard" class="exam-dashboard__back">← Режими</NuxtLink>
      </template>
      <template #right>
        <span class="exam-dashboard__header-label">Повний тест НМТ</span>
      </template>
    </AppHeader>

    <main class="exam-dashboard__main">
      <h1 class="exam-dashboard__title">Повний тест НМТ з історії України</h1>
      <p class="exam-dashboard__intro">
        30 завдань за 60 хвилин, як на справжньому тесті: таймер не зупиняється, а після завершення ви побачите
        бали за кожне завдання.
      </p>

      <div v-if="isVariantsLoading" class="exam-dashboard__variants">
        <div v-for="skeletonIndex in 2" :key="skeletonIndex" class="exam-dashboard__skeleton" />
      </div>
      <div v-else-if="hasVariantsFailed" class="exam-dashboard__error">
        Не вдалося завантажити варіанти. Спробуйте оновити сторінку.
      </div>
      <div v-else class="exam-dashboard__variants">
        <ExamVariantCard v-for="variant in examVariants" :key="variant.slug" :variant="variant" />
      </div>

      <h2 class="exam-dashboard__section-title">Ваші результати</h2>

      <div v-if="isHistoryLoading" class="exam-dashboard__skeleton" />
      <div v-else-if="hasHistoryLoadFailed" class="exam-dashboard__error">
        Не вдалося завантажити історію. Спробуйте оновити сторінку.
      </div>
      <p v-else-if="!examHistory || examHistory.length === 0" class="exam-dashboard__empty">
        Ви ще не проходили повний тест.
      </p>
      <div v-else class="exam-dashboard__list">
        <div v-for="attempt in examHistory" :key="attempt.id" class="exam-dashboard__attempt-item">
          <NuxtLink :to="`/exam/results/${attempt.id}`" class="exam-dashboard__attempt">
            <span class="exam-dashboard__attempt-title">{{ attempt.variant.title }}</span>
            <span class="exam-dashboard__attempt-meta">
              {{ formatDate(attempt.completedAt) }}
              <AttemptFinishInfo
                :finish-reason="attempt.finishReason"
                :started-at="attempt.startedAt"
                :completed-at="attempt.completedAt"
              />
            </span>
            <span class="exam-dashboard__attempt-score">{{ attempt.score }} / {{ attempt.maxScore }}</span>
          </NuxtLink>
          <button
            type="button"
            class="exam-dashboard__delete"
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

      <p class="exam-dashboard__attribution">
        Завдання взято з демонстраційних варіантів НМТ з історії України, оприлюднених Українським центром
        оцінювання якості освіти (testportal.gov.ua). Бали показано за шкалою 0–54, без переведення у 100–200.
      </p>
    </main>

    <ConfirmDialog
      :is-open="attemptPendingDelete !== null"
      title="Видалити результат?"
      :message="deleteDialogMessage"
      confirm-label="Видалити назавжди"
      :is-pending="isDeleting"
      :error-message="deleteErrorMessage"
      @confirm="confirmDelete"
      @cancel="attemptPendingDelete = null"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDeleteExamAttempt, useExamHistory, useExamVariants } from '~/composables/useExam'
import type { ExamAttemptSummary } from '~/api/generated/model'
import { formatDate } from '~/utils/quiz'

definePageMeta({ middleware: 'auth', title: 'Повний тест НМТ' })

const { data: examVariants, isLoading: isVariantsLoading, isError: hasVariantsFailed } = useExamVariants()
const {
  data: examHistory,
  isLoading: isHistoryLoading,
  isError: isHistoryError,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  fetchNextPage,
} = useExamHistory()
const { mutateAsync: deleteAttempt, isPending: isDeleting } = useDeleteExamAttempt()

// A failed next page also sets `isError`; the loaded attempts stay on screen then
const hasHistoryLoadFailed = computed((): boolean => isHistoryError.value && examHistory.value === undefined)

const attemptPendingDelete = ref<ExamAttemptSummary | null>(null)
const deleteErrorMessage = ref<string | undefined>(undefined)

const deleteDialogMessage = computed((): string => {
  const attempt = attemptPendingDelete.value
  if (!attempt) return ''
  return `Результат ${attempt.score} / ${attempt.maxScore} від ${formatDate(attempt.completedAt)} буде видалено назавжди. Цю дію неможливо скасувати.`
})

const openDeleteDialog = (attempt: ExamAttemptSummary): void => {
  deleteErrorMessage.value = undefined
  attemptPendingDelete.value = attempt
}

const confirmDelete = async (): Promise<void> => {
  const attempt = attemptPendingDelete.value
  if (!attempt) return

  try {
    await deleteAttempt({ id: attempt.id })
    attemptPendingDelete.value = null
  } catch {
    deleteErrorMessage.value = 'Не вдалося видалити результат. Спробуйте ще раз.'
  }
}

const loadNextHistoryPage = async (): Promise<void> => {
  // Failures surface through `isFetchNextPageError`, which shows the retry button
  await fetchNextPage()
}
</script>

<style lang="scss" scoped>
.exam-dashboard {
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
    margin: 0 0 1.75rem;
    font-size: 0.95rem;
    line-height: 1.6;
    color: $color-text-body;
  }

  &__variants {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
    gap: 1rem;
    margin-bottom: 2.5rem;
  }

  &__skeleton {
    height: 10rem;
    border-radius: $radius-lg;

    @include skeleton;
  }

  &__error {
    margin-bottom: 2rem;

    @include load-error;
  }

  &__section-title {
    margin: 0 0 1rem;
    font-size: 1.25rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__empty {
    margin: 0;
    padding: 2rem;
    font-size: 0.9rem;
    text-align: center;
    color: $color-text-secondary;
    background: $color-surface;
    border: 2px dashed $color-border;
    border-radius: $radius-xl;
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
  }

  &__attempt {
    display: grid;
    flex: 1;
    grid-template-columns: 1fr auto;
    gap: 0.25rem 1rem;
    padding: 1.1rem 0.5rem 1.1rem 1.5rem;
    text-decoration: none;
  }

  &__attempt-title {
    font-size: 0.95rem;
    font-weight: 500;
    color: $color-text-primary;
  }

  &__attempt-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    grid-row: 2;
    gap: 0.5rem;
    font-size: 0.8rem;
    font-weight: 300;
    color: $color-text-muted;
  }

  &__attempt-score {
    grid-row: 1 / span 2;
    align-self: center;
    font-size: 1rem;
    font-weight: 700;
    color: $color-text-primary;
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

    &:hover,
    &:focus-visible {
      background: $color-error-bg;
      border-color: $color-error-border;
    }
  }

  &__attribution {
    margin: 2.5rem 0 0;
    font-size: 0.8rem;
    line-height: 1.6;
    color: $color-text-muted;
  }
}
</style>
