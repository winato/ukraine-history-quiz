<template>
  <div class="exam-results">
    <div class="exam-results__bg" />

    <AppHeader max-width="760px">
      <template #left>
        <NuxtLink to="/exam" class="exam-results__back">← Всі тести НМТ</NuxtLink>
      </template>
      <template #right>
        <span class="exam-results__header-label">Результат повного тесту</span>
      </template>
    </AppHeader>

    <main class="exam-results__main">
      <div v-if="isLoading" class="exam-results__skeletons">
        <div class="exam-results__skeleton exam-results__skeleton--summary" />
        <div v-for="taskIndex in 4" :key="taskIndex" class="exam-results__skeleton exam-results__skeleton--task" />
      </div>

      <div v-else-if="isError || !attemptDetail" class="exam-results__error">
        Не вдалося завантажити результат. Поверніться назад і спробуйте знову.
      </div>

      <template v-else>
        <section class="exam-results__summary" aria-labelledby="exam-score-heading">
          <p class="exam-results__summary-label">{{ attemptDetail.variant.title }}</p>
          <h1 id="exam-score-heading" :class="['exam-results__score', `exam-results__score--${scoreLevel}`]">
            {{ attemptDetail.score }} / {{ attemptDetail.maxScore }}
          </h1>
          <p class="exam-results__summary-detail">{{ formatPoints(attemptDetail.score) }} з {{ attemptDetail.maxScore }} можливих</p>
          <p v-if="isTimedOut" class="exam-results__timeout-note">
            Час вийшов: зараховано відповіді, збережені до завершення часу
          </p>
          <p class="exam-results__summary-date">{{ formatDate(attemptDetail.completedAt) }}</p>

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

          <div class="exam-results__actions">
            <NuxtLink :to="retakePath" class="exam-results__btn-primary">Пройти цей варіант знову</NuxtLink>
            <NuxtLink to="/exam" class="exam-results__btn-secondary">Всі тести НМТ</NuxtLink>
          </div>
        </section>

        <h2 class="exam-results__review-title">Розбір завдань</h2>
        <div class="exam-results__review">
          <ExamTaskReview v-for="review in attemptDetail.tasks" :key="review.number" :review="review" />
        </div>
      </template>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useExamAttemptDetail } from '~/composables/useExam'
import { EXAM_SECTION_TITLES, formatPoints } from '~/utils/exam'
import { formatDate, toScoreLevel, type ScoreLevel } from '~/utils/quiz'

interface SectionRow {
  readonly range: string
  readonly title: string
  readonly score: number
  readonly maxScore: number
}

definePageMeta({ middleware: 'auth', title: 'Результат повного тесту' })

const route = useRoute()
const attemptId = route.params.id as string

const { data: attemptDetail, isLoading, isError } = useExamAttemptDetail(attemptId)

const isTimedOut = computed((): boolean => attemptDetail.value?.finishReason === 'timeout')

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

const retakePath = computed((): string => `/exam/take?variant=${attemptDetail.value?.variant.slug ?? ''}`)
</script>

<style lang="scss" scoped>
.exam-results {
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
    max-width: 760px;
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
    font-size: 4rem;
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;

    &--high {
      color: $color-success;
    }

    // Large text needs 3:1; the base warning shade is 2.9:1 on white
    &--mid {
      color: $color-warning-text;
    }

    &--low {
      color: $color-error;
    }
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
    margin: 0 0 1.5rem;
    font-size: 0.8rem;
    font-weight: 300;
    color: $color-text-muted;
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

  &__actions {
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
    transition: background 0.15s;

    &:hover {
      background: $color-primary-subtle;
    }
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
