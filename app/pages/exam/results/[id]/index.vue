<template>
  <AppPage :back-to="ROUTES.exam" back-label="Всі тести НМТ" header-label="Результат повного тесту">
    <div v-if="isLoading" class="exam-results__skeletons">
      <div class="exam-results__skeleton exam-results__skeleton--summary" />
      <div v-for="taskIndex in 4" :key="taskIndex" class="exam-results__skeleton exam-results__skeleton--task" />
    </div>

    <div v-else-if="isError || !attemptDetail" class="exam-results__error">
      Не вдалося завантажити результат. Поверніться назад і спробуйте знову.
    </div>

    <template v-else>
      <AttemptResultSummary
        :label="attemptDetail.variant.title"
        :score-text="`${attemptDetail.score} / ${attemptDetail.maxScore}`"
        :score-level="scoreLevel"
        :finish-reason="attemptDetail.finishReason"
        :completed-at="attemptDetail.completedAt"
      >
        <template #detail>{{ formatPoints(attemptDetail.score) }} з {{ attemptDetail.maxScore }} можливих</template>

        <table class="exam-results__sections">
          <caption class="exam-results__sections-caption">Бали за частинами тесту</caption>
          <tbody>
            <tr v-for="section in sectionRows" :key="section.range">
              <th scope="row" class="exam-results__section-name">
                <span class="exam-results__section-range">{{ section.range }}</span>
                {{ section.title }}
              </th>
              <td class="exam-results__section-score">{{ section.score }} / {{ section.maxScore }}</td>
            </tr>
          </tbody>
        </table>

        <template #actions>
          <AppButton :to="retakePath">Пройти цей варіант знову</AppButton>
          <AppButton variant="secondary" :to="ROUTES.exam">Всі тести НМТ</AppButton>
        </template>
      </AttemptResultSummary>

      <h2 class="exam-results__review-title">Розбір завдань</h2>
      <div class="exam-results__review">
        <ExamTaskReview v-for="review in attemptDetail.tasks" :key="review.number" :review="review" />
      </div>
    </template>
  </AppPage>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useExamAttemptDetail } from '~/composables/useExam'
import { EXAM_SECTION_TITLES, formatPoints } from '~/utils/exam'
import { ROUTES, toExamTakePath } from '~/utils/routes'
import { toScoreLevel, type ScoreLevel } from '~/utils/score'
import type { SectionRow } from './exam-results.types'

definePageMeta({ middleware: 'auth', title: 'Результат повного тесту' })

const route = useRoute()
const attemptId = route.params.id as string

const { data: attemptDetail, isLoading, isError } = useExamAttemptDetail(attemptId)

const scoreLevel = computed((): ScoreLevel =>
  attemptDetail.value ? toScoreLevel(Math.round((attemptDetail.value.score / attemptDetail.value.maxScore) * 100)) : 'low',
)

const sectionRows = computed((): Array<SectionRow> =>
  (attemptDetail.value?.sections ?? []).map((section) => ({
    range: `${section.firstTaskNumber}–${section.lastTaskNumber}`,
    title: EXAM_SECTION_TITLES[section.type],
    score: section.score,
    maxScore: section.maxScore,
  })),
)

const retakePath = computed((): string => toExamTakePath(attemptDetail.value?.variant.slug ?? ''))
</script>

<style lang="scss" scoped>
.exam-results {
  &__skeletons {
    @include skeleton-stack;
  }

  &__skeleton {
    @include skeleton-block($radius-xl);

    &--summary {
      height: 16rem;
    }

    &--task {
      height: 8rem;
    }
  }

  &__error {
    @include load-error;
  }

  &__sections {
    width: 100%;
    max-width: 26rem;
    margin: 0 auto 1.75rem;
    border-collapse: collapse;
  }

  &__sections-caption {
    margin-bottom: 0.5rem;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__section-name,
  &__section-score {
    padding: 0.45rem 0;
    font-size: 0.875rem;
    border-bottom: 1px solid $color-border;
  }

  &__section-name {
    font-weight: 400;
    text-align: left;
    color: $color-text-body;
  }

  &__section-range {
    display: inline-block;
    min-width: 3.25rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__section-score {
    font-weight: 700;
    text-align: right;
    color: $color-text-primary;
  }

  &__review-title {
    margin: 0 0 1rem;
    font-size: 1.15rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__review {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
}
</style>
