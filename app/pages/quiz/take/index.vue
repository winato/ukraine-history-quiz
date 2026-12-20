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
      <div v-if="isLoading" class="quiz__skeletons">
        <div class="quiz__skeleton quiz__skeleton--title" />
        <div v-for="optionIndex in 4" :key="optionIndex" class="quiz__skeleton quiz__skeleton--option" />
      </div>

      <GuestRegisterPrompt
        v-else-if="guestPrompt"
        :title="guestPrompt.title"
        :text="guestPrompt.text"
        callback-path="/quiz"
      />

      <div v-else-if="hasNoMistakes" class="quiz__notice">
        <p class="quiz__notice-text">Помилок немає: усі питання, на які ви відповіли неправильно, вже виправлено.</p>
        <NuxtLink v-if="!isGuest" to="/quiz" class="quiz__notice-link">До ваших тестів</NuxtLink>
      </div>

      <ActiveAttemptChoice
        v-else-if="hasActiveAttemptConflict"
        :active-mode="activeAttemptMode"
        :is-pending="isStartPending"
        @continue-active="continueActiveAttempt"
        @finish-active="finishActiveAndStart"
      />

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
import { useRoute, useRouter } from 'vue-router'
import { useAttemptSubmit } from '~/composables/useAttemptSubmit'
import { useCountdown } from '~/composables/useCountdown'
import { useQuizProgress } from '~/composables/useQuizProgress'
import { useCreateGuestSession, useSaveTestAnswer, useStartTestAttempt, useSubmitTest } from '~/composables/useQuiz'
import type { AttemptMode, SubmitTestResult, TestAttemptSession } from '~/api/generated/model'

definePageMeta({ middleware: 'auth-or-guest', title: 'Тест' })

const route = useRoute()
const router = useRouter()

// Anything but `mistakes` (absent, mistyped) starts the default random attempt
const requestedMode: AttemptMode = route.query.mode === 'mistakes' ? 'mistakes' : 'random'

const { status } = useAuth()
const {
  mutate: startTestAttempt,
  data: attemptSession,
  isError: hasStartFailed,
  error: startError,
  isPending: isStartPending,
} = useStartTestAttempt()
const { mutateAsync: createGuestSession, isError: hasGuestSessionFailed, error: guestSessionError } = useCreateGuestSession()
const { mutate: saveTestAnswer } = useSaveTestAnswer()
const { mutateAsync: submitTest, isPending: isSubmitting } = useSubmitTest()
const { remainingSeconds, isExpired, start: startCountdown, stop: stopCountdown } = useCountdown()

const isGuest = computed((): boolean => status.value === 'unauthenticated')

const GUEST_LIMIT_TITLE = 'Ви вже пройшли пробний тест'
const GUEST_LIMIT_TEXT =
  'Без реєстрації тест можна пройти лише один раз. Зареєструйтесь або увійдіть, щоб проходити тести далі й бачити свій прогрес.'
const TOO_MANY_REQUESTS_TEXT = 'Спробуйте пізніше або зареєструйтесь.'
const GUEST_LIMIT_STATUS = 403
const TOO_MANY_REQUESTS_STATUS = 429
const ALREADY_SIGNED_IN_STATUS = 409
const NO_MISTAKES_STATUS = 422
const ACTIVE_ATTEMPT_IN_OTHER_MODE_STATUS = 409

// The guest cookie is httpOnly, so the client can't tell if it has one: the session call reuses a valid cookie.
// 409 means a user session appeared meanwhile, which is fine to start with
const ensureGuestSession = async (): Promise<boolean> => {
  try {
    await createGuestSession()
    return true
  } catch (sessionError: unknown) {
    return (sessionError as { status?: number }).status === ALREADY_SIGNED_IN_STATUS
  }
}

// Started on the client only: the server creates (or resumes) the attempt, so SSR must not trigger it
onMounted(async (): Promise<void> => {
  if (isGuest.value && !(await ensureGuestSession())) return
  startTestAttempt({ data: { mode: requestedMode } })
})

// Limit reached or too many guest sessions: the visitor is invited to register instead of seeing a load error
const guestPrompt = computed((): { readonly title: string; readonly text: string } | null => {
  if (hasStartFailed.value && startError.value?.status === GUEST_LIMIT_STATUS) {
    // Own copy instead of the server's generic message: the visitor should learn why they can't start again
    return { title: GUEST_LIMIT_TITLE, text: GUEST_LIMIT_TEXT }
  }
  if (hasGuestSessionFailed.value && guestSessionError.value?.status === TOO_MANY_REQUESTS_STATUS) {
    return { title: 'Забагато спроб', text: guestSessionError.value.data?.message ?? TOO_MANY_REQUESTS_TEXT }
  }
  return null
})

// Reached by a stale link or a second tab: the dashboard only offers mistakes mode when there are some
const hasNoMistakes = computed(
  (): boolean => hasStartFailed.value && startError.value?.status === NO_MISTAKES_STATUS,
)

// An attempt of the other kind is in progress: the user decides whether to go back to it or end it
const hasActiveAttemptConflict = computed(
  (): boolean => hasStartFailed.value && startError.value?.status === ACTIVE_ATTEMPT_IN_OTHER_MODE_STATUS,
)
const activeAttemptMode: AttemptMode = requestedMode === 'mistakes' ? 'random' : 'mistakes'

const continueActiveAttempt = (): void => {
  // Without a mode the server resumes whatever is active
  startTestAttempt(
    { data: {} },
    {
      onSuccess: async (session: TestAttemptSession): Promise<void> => {
        // So a reload resumes it instead of asking again
        await router.replace({ query: session.mode === 'mistakes' ? { mode: 'mistakes' } : {} })
      },
    },
  )
}

const finishActiveAndStart = (): void => {
  startTestAttempt({ data: { mode: requestedMode, finishActiveAttempt: true } })
}

const questions = computed(() => attemptSession.value?.questions)
const isError = computed((): boolean => hasStartFailed.value || hasGuestSessionFailed.value)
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

// Without an attempt there is no question to count: the header names the state instead. While loading,
// a question number would flash even for a guest who is about to get the "already tried" prompt
const headerLabel = computed((): string => {
  if (guestPrompt.value) return 'Пробний тест'
  if (hasNoMistakes.value) return 'Робота над помилками'
  if (hasActiveAttemptConflict.value) return 'Незавершений тест'
  if (isError.value) return 'Тест недоступний'
  if (!attemptSession.value || !questions.value) return 'Завантаження…'
  const progressLabel = `Питання ${currentQuestionIndex.value + 1} із ${questions.value.length}`
  // The session's mode, not the requested one: a resumed attempt keeps the mode it was started in
  return attemptSession.value.mode === 'mistakes' ? `Помилки · ${progressLabel}` : progressLabel
})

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
  attemptId: () => attemptSession.value?.id,
  sendSubmit: (attemptId: string): Promise<SubmitTestResult> =>
    submitTest({ id: attemptId, data: { answers: toAttemptAnswers() } }),
  isSubmitting,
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
