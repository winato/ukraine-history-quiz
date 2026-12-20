<template>
  <div class="quiz">
    <div class="quiz__bg" />

    <AppHeader max-width="680px">
      <template #left>
        <NuxtLink to="/quiz" class="quiz__back">← Назад</NuxtLink>
      </template>
      <template #right>
        <div class="quiz__status">
          <span class="quiz__progress-label">{{ progressLabel }}</span>
          <QuizTimer v-if="remainingSeconds !== null" :remaining-seconds="remainingSeconds" />
        </div>
      </template>
    </AppHeader>

    <main class="quiz__main">
      <div v-if="isLoading" class="quiz__skeletons">
        <div class="quiz__skeleton quiz__skeleton--title" />
        <div v-for="optionIndex in 4" :key="optionIndex" class="quiz__skeleton quiz__skeleton--option" />
      </div>

      <div v-else-if="isError" class="quiz__error">
        Не вдалося завантажити питання. Поверніться назад і спробуйте знову.
      </div>

      <div v-else-if="currentQuestion">
        <QuizTimeUpNotice v-if="isExpired" :has-submit-failed="hasSubmitFailed" @retry="submitAttempt" />

        <QuizTrack
          :question-ids="questionIds"
          :answered-question-ids="answeredQuestionIds"
          :current-index="currentQuestionIndex"
          :is-disabled="isLocked"
          @select="goToQuestion"
        />

        <QuizQuestionCard
          :question="currentQuestion"
          :selected-option-index="selectedAnswers[currentQuestion.id]"
          :is-disabled="isLocked"
          @select="handleOptionSelect(currentQuestion.id, $event)"
        >
          <QuizNav
            :can-go-back="canGoBack"
            :can-go-next="hasAnsweredCurrentQuestion"
            :is-last-question="isLastQuestion"
            :can-submit="hasAnsweredAllQuestions"
            :unanswered-question-count="unansweredQuestionCount"
            :is-submitting="isSubmitInProgress"
            :has-submit-failed="shouldShowSubmitError"
            :is-disabled="isLocked"
            @previous="goToPrevious"
            @next="goToNext"
            @submit="handleSubmit"
            @retry="submitAttempt"
            @show-unanswered="goToFirstUnanswered"
          />
        </QuizQuestionCard>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAttemptSubmit } from '~/composables/useAttemptSubmit'
import { useCountdown } from '~/composables/useCountdown'
import { useQuizProgress } from '~/composables/useQuizProgress'
import { useSaveTestAnswer, useStartTestAttempt } from '~/composables/useQuiz'
import type { SubmitTestResult, TestAttemptSession } from '~/api/generated/model'

definePageMeta({ middleware: 'auth', title: 'Тест' })

const router = useRouter()

const { mutate: startTestAttempt, data: attemptSession, isError } = useStartTestAttempt()
const { mutate: saveTestAnswer } = useSaveTestAnswer()
const { remainingSeconds, isExpired, start: startCountdown, stop: stopCountdown } = useCountdown()

// Started on the client only: the server creates (or resumes) the attempt, so SSR must not trigger it
onMounted(() => {
  startTestAttempt()
})

const questions = computed(() => attemptSession.value?.questions)
const isLoading = computed((): boolean => attemptSession.value === undefined && !isError.value)

const {
  currentQuestionIndex,
  selectedAnswers,
  currentQuestion,
  questionIds,
  answeredQuestionIds,
  unansweredQuestionCount,
  isLastQuestion,
  hasAnsweredCurrentQuestion,
  hasAnsweredAllQuestions,
  selectAnswer,
  restoreAnswers,
  goToQuestion,
  goToPrevious,
  goToNext,
  goToFirstUnanswered,
  toAttemptAnswers,
} = useQuizProgress(questions)

const progressLabel = computed(
  (): string => `Питання ${currentQuestionIndex.value + 1} із ${questions.value?.length ?? '…'}`,
)

// `expiresAt - serverNow` cancels out the device's clock offset. Counted from receipt, the client reaches
// 0:00 one response latency after the server's deadline, never before it: the auto-submit then always lands
// in the grace period and is recorded as a timeout, instead of racing the deadline
const toCountdownMilliseconds = (session: TestAttemptSession): number =>
  Date.parse(session.expiresAt) - Date.parse(session.serverNow)

// A resumed attempt (after a reload) comes back with the answers saved so far and its remaining time
watch(
  attemptSession,
  (session: TestAttemptSession | undefined): void => {
    if (!session) return
    restoreAnswers(session.savedAnswers)
    startCountdown(toCountdownMilliseconds(session))
  },
  { immediate: true },
)

const { isSubmitInProgress, hasSubmitted, hasSubmitFailed, submitAttempt } = useAttemptSubmit({
  attemptSession,
  collectAnswers: toAttemptAnswers,
  onSubmitted: async (submitResult: SubmitTestResult): Promise<void> => {
    stopCountdown()
    await router.push(`/quiz/results/${submitResult.id}`)
  },
})

const isLocked = computed((): boolean => isExpired.value || isSubmitInProgress.value || hasSubmitted.value)
const canGoBack = computed((): boolean => currentQuestionIndex.value > 0)
// While time is up, the notice above the track carries the retry instead
const shouldShowSubmitError = computed((): boolean => hasSubmitFailed.value && !isExpired.value)

const handleOptionSelect = (questionId: string, optionIndex: number): void => {
  if (isLocked.value) return
  selectAnswer(questionId, optionIndex)
  if (!attemptSession.value) return
  // Saved as the user answers, so a timed-out attempt is graded from them. A failed save is not retried:
  // the final submit sends the full snapshot, and the mutation keeps the error state
  saveTestAnswer({ id: attemptSession.value.id, data: { questionId, selectedOptionIndex: optionIndex } })
}

// Only the timeout submits with gaps: a manual submit still needs every question answered
const handleSubmit = async (): Promise<void> => {
  if (!hasAnsweredAllQuestions.value || isExpired.value) return
  await submitAttempt()
}

watch(isExpired, async (hasTimeRunOut: boolean): Promise<void> => {
  if (hasTimeRunOut) await submitAttempt()
})
</script>

<style lang="scss" scoped>
.quiz {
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

  &__status {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  &__progress-label {
    font-size: 0.85rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__main {
    position: relative;
    max-width: 680px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
  }

  &__skeletons {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  &__skeleton {
    border-radius: 0.75rem;

    @include skeleton;

    &--title {
      width: 75%;
      height: 2.5rem;
    }

    &--option {
      height: 3.5rem;
    }
  }

  &__error {
    @include load-error;
  }
}
</style>
