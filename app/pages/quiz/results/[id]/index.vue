<template>
  <AppPage :back-to="isGuest ? undefined : ROUTES.quiz" back-label="Всі тести" header-label="Результати тесту">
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
      :callback-path="ROUTES.quiz"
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

      <AttemptResultSummary
        label="Ваш результат"
        :score-text="`${attemptDetail.percentage}%`"
        :score-level="toScoreLevel(attemptDetail.percentage)"
        :finish-reason="attemptDetail.finishReason"
        :completed-at="attemptDetail.completedAt"
      >
        <template #detail>
          {{ attemptDetail.score }} із {{ attemptDetail.totalQuestions }} правильно
          <AttemptModeBadge :mode="attemptDetail.mode" />
        </template>
        <template v-if="mistakesProgressText" #progress>
          <p class="results__mistakes-progress">{{ mistakesProgressText }}</p>
        </template>
        <template v-if="!isGuest" #actions>
          <AppButton v-if="hasMistakesLeft" :to="ROUTES.mistakesTake">Ще раз помилки</AppButton>
          <AppButton :variant="hasMistakesLeft ? 'secondary' : 'primary'" :to="ROUTES.quizTake">Пройти знову</AppButton>
          <AppButton variant="secondary" :to="ROUTES.quiz">Всі тести</AppButton>
          <ShareResult :attempt-id="attemptId" :share-token="attemptDetail.shareToken" />
        </template>
      </AttemptResultSummary>

      <AttemptAnswerReview :answers="attemptDetail.answers" />
    </div>
  </AppPage>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useIsGuest } from '~/composables/useIsGuest'
import { useMistakesSummary, useTestAttemptDetail } from '~/composables/useQuiz'
import { isApiError } from '~/utils/api-error'
import { ROUTES, toQuizResultPath } from '~/utils/routes'
import { toScoreLevel } from '~/utils/score'

definePageMeta({ middleware: 'auth-or-guest', title: 'Результат тесту' })

const route = useRoute()
const attemptId = route.params.id as string

const { data: attemptDetail, isLoading, isError, error } = useTestAttemptDetail(attemptId)

const isGuest = useIsGuest()
// User-only endpoint; a guest has no mistakes mode anyway
const { data: mistakesSummary } = useMistakesSummary(() => !isGuest.value)
const resultPath = toQuizResultPath(attemptId)
// Guest results are deleted after 7 days; the server answers 404 for those (and for foreign attempts)
const isResultExpired = computed(
  (): boolean => isGuest.value && isError.value && isApiError(error.value, 'ATTEMPT_NOT_FOUND'),
)

const remainingMistakeCount = computed((): number | undefined => mistakesSummary.value?.count)
const hasMistakesLeft = computed((): boolean => (remainingMistakeCount.value ?? 0) > 0)

// Every question in a mistakes attempt was a mistake, so each correct answer took one off the list. The
// remaining count is today's, so for an older attempt it also reflects what happened since
const mistakesProgressText = computed((): string | null => {
  if (attemptDetail.value?.mode !== 'mistakes' || remainingMistakeCount.value === undefined) return null
  return `Виправлено ${attemptDetail.value.score}, залишилось ${remainingMistakeCount.value}`
})
</script>

<style lang="scss" scoped>
.results {
  &__skeletons {
    @include skeleton-stack;
  }

  &__skeleton {
    @include skeleton-block($radius-xl);

    &--summary { height: 10rem; }
    &--answer  { height: 6rem; }
  }

  &__error {
    @include load-error;
  }

  &__mistakes-progress {
    margin: 0 0 0.25rem;
    font-size: 0.9rem;
    font-weight: 500;
    color: $color-text-body;
  }
}
</style>
