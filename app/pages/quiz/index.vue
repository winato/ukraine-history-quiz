<template>
  <AppPage :back-to="ROUTES.dashboard" back-label="Режими" header-label="Швидкий квіз">
    <h1 class="quiz-page__title">Швидкий квіз з історії України</h1>
    <p class="quiz-page__intro">
      10 випадкових питань з НМТ за 10 хвилин. Таймер не зупиняється: коли час вийде, квіз завершиться з
      відповідями, які ви встигли дати.
    </p>
    <div class="quiz-page__actions">
      <AppButton :to="ROUTES.quizTake">Почати квіз</AppButton>
      <MistakesPracticeButton
        :mistake-count="mistakesSummary?.count"
        :has-load-failed="hasMistakesSummaryFailed"
      />
    </div>

    <AttemptHistorySection
      :history="testHistory"
      :deletion="testDeletion"
      :describe-attempt="describeAttempt"
      :to-result-path="toQuizResultPath"
      empty-title="Ще немає тестів"
      empty-hint="Пройдіть перший тест, щоб побачити результати тут."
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
    </AttemptHistorySection>
  </AppPage>
</template>

<script setup lang="ts">
import { useDeleteTestAttempt, useMistakesSummary, useTestHistory } from '~/composables/useQuiz'
import { ROUTES, toQuizResultPath } from '~/utils/routes'
import { toScoreLevel } from '~/utils/score'
import type { TestAttemptSummary } from '~/api/generated/model'

definePageMeta({ middleware: 'auth', title: 'Швидкий квіз' })

const testHistory = useTestHistory()
const testDeletion = useDeleteTestAttempt()
const { data: mistakesSummary, isError: hasMistakesSummaryFailed } = useMistakesSummary()

const describeAttempt = ({ score, totalQuestions }: TestAttemptSummary): string => `${score} / ${totalQuestions}`
</script>

<style lang="scss" scoped>
.quiz-page {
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

  &__score {
    padding: 0.3rem 0.85rem;
    font-size: 0.85rem;
    font-weight: 700;
    border-radius: $radius-full;

    &--high {
      @include tone(success);
    }

    &--mid {
      @include tone(warning);
    }

    &--low {
      @include tone(error);
    }
  }
}
</style>
