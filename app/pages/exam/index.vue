<template>
  <AppPage :back-to="ROUTES.dashboard" back-label="Режими" header-label="Повний тест НМТ">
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

    <AttemptHistorySection
      :history="examHistory"
      :deletion="examDeletion"
      :describe-attempt="describeAttempt"
      :to-result-path="toExamResultPath"
      empty-title="Ви ще не проходили повний тест."
    >
      <template #title="{ attempt }">{{ attempt.variant.title }}</template>
      <template #score="{ attempt }">
        <span class="exam-dashboard__score">{{ attempt.score }} / {{ attempt.maxScore }}</span>
      </template>
    </AttemptHistorySection>

    <p class="exam-dashboard__attribution">
      Завдання взято з демонстраційних варіантів НМТ з історії України, оприлюднених Українським центром
      оцінювання якості освіти (testportal.gov.ua). Бали показано за шкалою 0–54, без переведення у 100–200.
    </p>
  </AppPage>
</template>

<script setup lang="ts">
import { useDeleteExamAttempt, useExamHistory, useExamVariants } from '~/composables/useExam'
import { ROUTES, toExamResultPath } from '~/utils/routes'
import type { ExamAttemptSummary } from '~/api/generated/model'

definePageMeta({ middleware: 'auth', title: 'Повний тест НМТ' })

const { data: examVariants, isLoading: isVariantsLoading, isError: hasVariantsFailed } = useExamVariants()
const examHistory = useExamHistory()
const examDeletion = useDeleteExamAttempt()

const describeAttempt = ({ score, maxScore }: ExamAttemptSummary): string => `${score} / ${maxScore}`
</script>

<style lang="scss" scoped>
.exam-dashboard {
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
