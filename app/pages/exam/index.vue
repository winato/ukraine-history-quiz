<template>
  <div class="exam-dashboard">
    <div class="exam-dashboard__bg" />

    <AppHeader back-to="/dashboard" back-label="Режими">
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

      <AttemptHistoryList
        :attempts="examHistory"
        :is-loading="isHistoryLoading"
        :is-error="isHistoryError"
        :has-next-page="hasNextPage"
        :is-fetching-next-page="isFetchingNextPage"
        :is-fetch-next-page-error="isFetchNextPageError"
        :to-result-path="toResultPath"
        empty-title="Ви ще не проходили повний тест."
        @load-more="loadNextHistoryPage"
        @delete-requested="openDialog"
      >
        <template #title="{ attempt }">{{ attempt.variant.title }}</template>
        <template #score="{ attempt }">
          <span class="exam-dashboard__score">{{ attempt.score }} / {{ attempt.maxScore }}</span>
        </template>
      </AttemptHistoryList>

      <p class="exam-dashboard__attribution">
        Завдання взято з демонстраційних варіантів НМТ з історії України, оприлюднених Українським центром
        оцінювання якості освіти (testportal.gov.ua). Бали показано за шкалою 0–54, без переведення у 100–200.
      </p>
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
import { useDeleteExamAttempt, useExamHistory, useExamVariants } from '~/composables/useExam'
import type { ExamAttemptSummary } from '~/api/generated/model'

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

const { isDialogOpen, dialogMessage, deleteErrorMessage, openDialog, closeDialog, confirmDelete } =
  useDeleteAttemptDialog({
    deleteAttempt,
    describeAttempt: ({ score, maxScore }: ExamAttemptSummary): string => `${score} / ${maxScore}`,
  })

const toResultPath = (attemptId: string): string => `/exam/results/${attemptId}`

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
    @include skeleton-block($height: 10rem);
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

  &__score {
    font-size: 1rem;
    font-weight: 700;
    white-space: nowrap;
    color: $color-text-primary;
  }

  &__attribution {
    margin: 2.5rem 0 0;
    font-size: 0.8rem;
    line-height: 1.6;
    color: $color-text-muted;
  }
}
</style>
