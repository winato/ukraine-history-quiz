<template>
  <div class="quiz">
    <div class="quiz__bg" />

    <AppHeader max-width="680px">
      <template #left>
        <NuxtLink v-if="!isGuest" to="/quiz" class="quiz__back">← Назад</NuxtLink>
      </template>
      <template #right>
        <div class="quiz__status">
          <span class="quiz__progress-label">{{ headerLabel }}</span>
          <QuizTimer v-if="remainingSeconds !== null" :remaining-seconds="remainingSeconds" />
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
        :active-mode="activeAttemptMode"
        :is-pending="isStartPending"
        @continue-active="continueActiveAttempt"
        @finish-active="finishActiveAndStart"
      />

      <div v-else-if="startState.kind === 'error'" class="quiz__error">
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
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useQuizProgress } from '~/composables/useQuizProgress'
import { useSaveTestAnswer, useSubmitTest } from '~/composables/useQuiz'
import { useQuizStart, type QuizStartState } from '~/composables/useQuizStart'
import { useTimedAttempt } from '~/composables/useTimedAttempt'
import type { AttemptMode, SubmitTestResult } from '~/api/generated/model'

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

const GUEST_LIMIT_TITLE = 'Ви вже пройшли пробний тест'
const GUEST_LIMIT_TEXT =
  'Без реєстрації тест можна пройти лише один раз. Зареєструйтесь або увійдіть, щоб проходити тести далі й бачити свій прогрес.'
const TOO_MANY_REQUESTS_TEXT = 'Спробуйте пізніше або зареєструйтесь.'

// Limit reached or too many guest sessions: the visitor is invited to register instead of seeing a load error
const guestPrompt = computed((): { readonly title: string; readonly text: string } | null => {
  // Own copy instead of the server's generic message: the visitor should learn why they can't start again
  if (startState.value.kind === 'guestLimit') return { title: GUEST_LIMIT_TITLE, text: GUEST_LIMIT_TEXT }
  if (startState.value.kind === 'tooManyRequests') {
    return { title: 'Забагато спроб', text: startState.value.message ?? TOO_MANY_REQUESTS_TEXT }
  }
  return null
})

const activeAttemptMode: AttemptMode = requestedMode === 'mistakes' ? 'random' : 'mistakes'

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

const HEADER_LABELS: Readonly<Record<Exclude<QuizStartState['kind'], 'ready'>, string>> = {
  // While loading, a question number would flash even for a guest who is about to get the "already tried" prompt
  loading: 'Завантаження…',
  guestLimit: 'Пробний тест',
  tooManyRequests: 'Пробний тест',
  noMistakes: 'Робота над помилками',
  conflict: 'Незавершений тест',
  error: 'Тест недоступний',
}

// Without an attempt there is no question to count: the header names the state instead
const headerLabel = computed((): string => {
  const state = startState.value
  if (state.kind !== 'ready') return HEADER_LABELS[state.kind]
  const progressLabel = `Питання ${currentQuestionIndex.value + 1} із ${state.session.questions.length}`
  // The session's mode, not the requested one: a resumed attempt keeps the mode it was started in
  return state.session.mode === 'mistakes' ? `Помилки · ${progressLabel}` : progressLabel
})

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
