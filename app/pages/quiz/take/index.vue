<template>
  <div class="quiz">
    <div class="quiz__bg" />

    <AppHeader max-width="680px" :back-to="isGuest ? undefined : '/quiz'" back-label="Назад">
      <template #right>
        <div class="quiz__status">
          <span class="quiz__progress-label">{{ headerLabel }}</span>
          <AttemptTimer v-if="remainingSeconds !== null" :remaining-seconds="remainingSeconds" />
        </div>
      </template>
    </AppHeader>

    <main class="quiz__main">
      <div v-if="startState.kind === 'loading'" class="quiz__skeletons">
        <div class="quiz__skeleton quiz__skeleton--title" />
        <div v-for="optionIndex in 4" :key="optionIndex" class="quiz__skeleton quiz__skeleton--option" />
      </div>

      <GuestRegisterPrompt
        v-else-if="guestPrompt"
        :title="guestPrompt.title"
        :text="guestPrompt.text"
        callback-path="/quiz"
      />

      <div v-else-if="startState.kind === 'noMistakes'" class="quiz__notice">
        <p class="quiz__notice-text">Помилок немає: усі питання, на які ви відповіли неправильно, вже виправлено.</p>
        <NuxtLink v-if="!isGuest" to="/quiz" class="quiz__notice-link">До ваших тестів</NuxtLink>
      </div>

      <ActiveAttemptChoice
        v-else-if="startState.kind === 'conflict'"
        :title="toActiveAttemptTitle(requestedMode)"
        :is-pending="isStartPending"
        @continue-active="continueActiveAttempt"
        @finish-active="finishActiveAndStart"
      />

      <div v-else-if="startState.kind === 'error'" class="quiz__error">
        Не вдалося завантажити питання. Поверніться назад і спробуйте знову.
      </div>

      <div v-else-if="currentQuestion">
        <AttemptTimeUpNotice v-if="isExpired" :has-submit-failed="hasSubmitFailed" @retry="submitAttempt" />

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
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useQuizProgress } from '~/composables/useQuizProgress'
import { useSaveTestAnswer, useSubmitTest } from '~/composables/useQuiz'
import { useQuizStart } from '~/composables/useQuizStart'
import { useTimedAttempt } from '~/composables/useTimedAttempt'
import type { AttemptMode, SubmitTestResult } from '~/api/generated/model'
import { toActiveAttemptTitle, toGuestPrompt, toHeaderLabel, type GuestPrompt } from './quiz-take.utils'

definePageMeta({ middleware: 'auth-or-guest', title: 'Тест' })

const route = useRoute()

// Anything but `mistakes` (absent, mistyped) starts the default random attempt
const requestedMode: AttemptMode = route.query.mode === 'mistakes' ? 'mistakes' : 'random'

const { status } = useAuth()
const isGuest = computed((): boolean => status.value === 'unauthenticated')

const { startState, attemptSession, isStartPending, continueActiveAttempt, finishActiveAndStart } = useQuizStart({
  requestedMode,
  isGuest,
})
const { mutate: saveTestAnswer } = useSaveTestAnswer()
const { mutateAsync: submitTest, isPending: isSubmitting } = useSubmitTest()

const guestPrompt = computed((): GuestPrompt | null => toGuestPrompt(startState.value))

const questions = computed(() => attemptSession.value?.questions)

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

const headerLabel = computed((): string => toHeaderLabel(startState.value, currentQuestionIndex.value))

const { remainingSeconds, isExpired, isLocked, isSubmitInProgress, hasSubmitFailed, submitAttempt } =
  useTimedAttempt({
    session: attemptSession,
    restoreAnswers,
    sendSubmit: (attemptId: string): Promise<SubmitTestResult> =>
      submitTest({ id: attemptId, data: { answers: toAttemptAnswers() } }),
    isSubmitting,
    toResultPath: (submitResult: SubmitTestResult): string => `/quiz/results/${submitResult.id}`,
  })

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
</script>

<style lang="scss" scoped>
.quiz {
  @include page-shell;

  &__bg {
    @include page-glow;
  }

  &__status {
    @include header-status;
  }

  &__progress-label {
    @include header-label;
  }

  &__main {
    position: relative;
    max-width: 680px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
  }

  &__skeletons {
    @include skeleton-stack;
  }

  &__skeleton {
    @include skeleton-block(0.75rem);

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

  &__notice {
    padding: 2rem;
    text-align: center;
    background: $color-surface;
    border-radius: $radius-xl;
    box-shadow: $shadow-sm;
  }

  &__notice-text {
    margin: 0 0 1rem;
    font-size: 0.95rem;
    color: $color-text-body;
  }

  &__notice-link {
    display: inline-flex;
    padding: 0.65rem 1.4rem;
    font-size: 0.9rem;
    text-decoration: none;

    @include button-primary;
  }
}
</style>
