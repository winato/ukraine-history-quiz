<template>
  <div class="quiz">
    <div class="quiz__bg" />

    <AppHeader max-width="680px">
      <template #left>
        <NuxtLink to="/quiz" class="quiz__back">← Назад</NuxtLink>
      </template>
      <template #right>
        <div class="quiz__status">
          <span class="quiz__progress-label">
            Питання {{ currentQuestionIndex + 1 }} із {{ questions?.length ?? '…' }}
          </span>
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
        <div v-if="isExpired" class="quiz__time-up">
          <p class="quiz__time-up-title">Час вийшов</p>
          <p v-if="hasSubmitFailed" class="quiz__time-up-text">
            Не вдалося відправити відповіді. Вони збережені, спробуйте ще раз.
          </p>
          <p v-else class="quiz__time-up-text">Відправляємо ваші відповіді…</p>
          <button v-if="hasSubmitFailed" type="button" class="quiz__btn-retry" @click="handleRetrySubmit">
            Спробувати знову
          </button>
        </div>

        <QuizTrack
          :question-ids="questionIds"
          :answered-question-ids="answeredQuestionIds"
          :current-index="currentQuestionIndex"
          :is-disabled="isLocked"
          @select="handleQuestionSelect"
        />

        <div class="quiz__card">
          <div class="quiz__meta">
            <span :class="['quiz__difficulty', `quiz__difficulty--${currentQuestion.difficulty}`]">
              {{ currentQuestion.difficulty }}
            </span>
            <span class="quiz__category">{{ currentQuestion.category }}</span>
          </div>

          <h2 class="quiz__question">{{ currentQuestion.text }}</h2>

          <div class="quiz__options">
            <button
              v-for="(option, optionIndex) in currentQuestion.options"
              :key="optionIndex"
              :class="['quiz__option', selectedAnswers[currentQuestion.id] === optionIndex ? 'quiz__option--selected' : '']"
              :disabled="isLocked"
              @click="handleOptionSelect(currentQuestion.id, optionIndex)"
            >
              <span class="quiz__option-letter">{{ ['А', 'Б', 'В', 'Г'][optionIndex] }}</span>
              <span>{{ option.text }}</span>
            </button>
          </div>

          <div class="quiz__nav">
            <button
              v-if="currentQuestionIndex > 0"
              :disabled="isLocked"
              class="quiz__btn-secondary"
              @click="handlePrevious"
            >
              Назад
            </button>
            <div v-else />

            <button
              v-if="!isLastQuestion"
              :disabled="!hasAnsweredCurrentQuestion || isLocked"
              class="quiz__btn-primary"
              @click="handleNext"
            >
              Далі
            </button>

            <div v-else class="quiz__finish">
              <button
                v-if="unansweredQuestionCount > 0"
                type="button"
                :disabled="isLocked"
                class="quiz__unanswered-hint"
                @click="handleUnansweredHintClick"
              >
                Без відповіді: {{ unansweredQuestionCount }}
              </button>

              <button
                :disabled="!hasAnsweredAllQuestions || isLocked"
                class="quiz__btn-submit"
                @click="handleSubmit"
              >
                <span v-if="isSubmitInProgress">Відправляємо…</span>
                <span v-else>Завершити тест</span>
              </button>
            </div>
          </div>

          <p v-if="hasSubmitFailed && !isExpired" class="quiz__submit-error" role="alert">
            Не вдалося завершити тест.
            <button type="button" class="quiz__btn-retry" @click="handleRetrySubmit">Спробувати знову</button>
          </p>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useCountdown } from '~/composables/useCountdown'
import { useSaveTestAnswer, useStartTestAttempt, useSubmitTest } from '~/composables/useQuiz'
import type { AttemptAnswer, SavedAnswer, TestAttemptSession } from '~/api/generated/model'

definePageMeta({ middleware: 'auth' })

const router = useRouter()

const { mutate: startTestAttempt, data: attemptSession, isError } = useStartTestAttempt()
const { mutate: saveTestAnswer } = useSaveTestAnswer()
const { mutateAsync: submitTest, isPending: isSubmitting } = useSubmitTest()
const { remainingSeconds, isExpired, start: startCountdown, stop: stopCountdown } = useCountdown()

// Started on the client only: the server creates (or resumes) the attempt, so SSR must not trigger it
onMounted(() => {
  startTestAttempt()
})

const questions = computed(() => attemptSession.value?.questions)
const isLoading = computed((): boolean => attemptSession.value === undefined && !isError.value)

const currentQuestionIndex = ref(0)
const selectedAnswers = ref<Record<string, number>>({})

const toSelectedAnswers = (savedAnswers: ReadonlyArray<SavedAnswer>): Record<string, number> =>
  savedAnswers.reduce<Record<string, number>>(
    (answersByQuestionId, { questionId, selectedOptionIndex }) =>
      selectedOptionIndex === null ? answersByQuestionId : { ...answersByQuestionId, [questionId]: selectedOptionIndex },
    {},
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
    selectedAnswers.value = toSelectedAnswers(session.savedAnswers)
    startCountdown(toCountdownMilliseconds(session))
  },
  { immediate: true },
)

const currentQuestion = computed(() => questions.value?.[currentQuestionIndex.value])

const isLastQuestion = computed(
  () => currentQuestionIndex.value === (questions.value?.length ?? 0) - 1,
)

const hasAnsweredCurrentQuestion = computed(
  () => currentQuestion.value !== undefined && selectedAnswers.value[currentQuestion.value.id] !== undefined,
)

const questionIds = computed((): Array<string> => questions.value?.map((question) => question.id) ?? [])

const answeredQuestionIds = computed(
  (): ReadonlySet<string> =>
    new Set(questionIds.value.filter((questionId) => selectedAnswers.value[questionId] !== undefined)),
)

const unansweredQuestionCount = computed(
  (): number => questionIds.value.length - answeredQuestionIds.value.size,
)

const hasAnsweredAllQuestions = computed(
  (): boolean => questionIds.value.length > 0 && unansweredQuestionCount.value === 0,
)

// Set synchronously when a submit starts, unlike the mutation's `isPending`, so a manual submit and the
// auto-submit at 0:00 in the same tick can't both go out
const isSubmitRequestPending = ref(false)
const hasSubmitted = ref(false)
const hasSubmitFailed = ref(false)

const isSubmitInProgress = computed((): boolean => isSubmitting.value || isSubmitRequestPending.value)
const isLocked = computed((): boolean => isExpired.value || isSubmitInProgress.value || hasSubmitted.value)

const handleOptionSelect = (questionId: string, optionIndex: number): void => {
  if (isLocked.value) return
  selectedAnswers.value = { ...selectedAnswers.value, [questionId]: optionIndex }
  if (!attemptSession.value) return
  // Saved as the user answers, so a timed-out attempt is graded from them. A failed save is not retried:
  // the final submit sends the full snapshot, and the mutation keeps the error state
  saveTestAnswer({ id: attemptSession.value.id, data: { questionId, selectedOptionIndex: optionIndex } })
}

const handleQuestionSelect = (questionIndex: number): void => {
  currentQuestionIndex.value = questionIndex
}

const handleUnansweredHintClick = (): void => {
  const firstUnansweredQuestionIndex = questionIds.value.findIndex(
    (questionId) => !answeredQuestionIds.value.has(questionId),
  )
  if (firstUnansweredQuestionIndex !== -1) {
    currentQuestionIndex.value = firstUnansweredQuestionIndex
  }
}

const handlePrevious = (): void => {
  if (currentQuestionIndex.value > 0) {
    currentQuestionIndex.value -= 1
  }
}

const handleNext = (): void => {
  if (!isLastQuestion.value) {
    currentQuestionIndex.value += 1
  }
}

// The server grades exactly the issued questions, so every one of them is sent; a gap is `null`
const toAttemptAnswer = (questionId: string): AttemptAnswer => ({
  questionId,
  selectedOptionIndex: selectedAnswers.value[questionId] ?? null,
})

// One path for the manual submit, the auto-submit at 0:00 and retries. After the deadline the server
// still answers with the graded result (`finishReason: 'timeout'`), so success always opens the results
const submitAttempt = async (): Promise<void> => {
  if (!attemptSession.value || isSubmitInProgress.value || hasSubmitted.value) return

  isSubmitRequestPending.value = true
  hasSubmitFailed.value = false
  try {
    const submitResult = await submitTest({
      id: attemptSession.value.id,
      data: { answers: questionIds.value.map(toAttemptAnswer) },
    })
    hasSubmitted.value = true
    stopCountdown()
    await router.push(`/quiz/results/${submitResult.id}`)
  } catch (submitError: unknown) {
    // The answers stay on the page (and the saved ones on the server); the user retries from the error.
    // A navigation failure after a successful submit is not a submit error, so it is rethrown
    if (hasSubmitted.value) throw submitError
    hasSubmitFailed.value = true
  } finally {
    isSubmitRequestPending.value = false
  }
}

// Only the timeout submits with gaps: a manual submit still needs every question answered
const handleSubmit = async (): Promise<void> => {
  if (!hasAnsweredAllQuestions.value || isExpired.value) return
  await submitAttempt()
}

const handleRetrySubmit = async (): Promise<void> => {
  await submitAttempt()
}

watch(isExpired, async (hasTimeRunOut: boolean): Promise<void> => {
  if (hasTimeRunOut) await submitAttempt()
})
</script>

<style lang="scss" scoped>
.quiz {
  position: relative;
  min-height: 100vh;
  background: linear-gradient(135deg, #eff6ff 0%, #fefce8 50%, #eff6ff 100%);

  &__bg {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 20% 50%, rgba(59, 130, 246, 0.07) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(234, 179, 8, 0.08) 0%, transparent 50%);
    pointer-events: none;
  }

  &__back {
    font-size: 0.875rem;
    font-weight: 500;
    color: #1d4ed8;
    text-decoration: none;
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
    color: #6b7280;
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
    background: rgba(229, 231, 235, 0.7);
    animation: pulse 1.5s ease-in-out infinite;

    &--title {
      width: 75%;
      height: 2.5rem;
    }

    &--option {
      height: 3.5rem;
    }
  }

  &__error {
    padding: 1.5rem;
    font-size: 0.9rem;
    text-align: center;
    color: #dc2626;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 0.875rem;
  }

  &__time-up {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1rem;
    padding: 1rem 1.25rem;
    text-align: center;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 0.875rem;
  }

  &__time-up-title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: #b91c1c;
  }

  &__time-up-text {
    margin: 0;
    font-size: 0.875rem;
    color: #374151;
  }

  &__submit-error {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: 0.75rem;
    margin: 1rem 0 0;
    font-size: 0.875rem;
    color: #b91c1c;
  }

  &__btn-retry {
    padding: 0.45rem 1rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.85rem;
    font-weight: 500;
    color: #fff;
    background: #b91c1c;
    border: none;
    border-radius: 0.6rem;
    cursor: pointer;
    transition: background 0.15s;

    &:hover {
      background: #991b1b;
    }
  }

  &__card {
    padding: 2rem;
    background: #fff;
    border-radius: 1.25rem;
    box-shadow: 0 4px 24px rgba(0, 0, 0, 0.07);
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 1rem;
  }

  &__difficulty {
    padding: 0.2rem 0.6rem;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    border-radius: 999px;

    &--easy   { background: #dcfce7; color: #15803d; }
    &--medium { background: #fef9c3; color: #a16207; }
    &--hard   { background: #fee2e2; color: #b91c1c; }
  }

  &__category {
    font-size: 0.8rem;
    font-weight: 300;
    color: #9ca3af;
  }

  &__question {
    margin: 0 0 1.5rem;
    font-size: 1.05rem;
    font-weight: 500;
    line-height: 1.6;
    color: #111827;
    white-space: pre-line;
  }

  &__options {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  &__option {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 0.75rem 1rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.9rem;
    font-weight: 400;
    text-align: left;
    color: #374151;
    background: #f9fafb;
    border: 1.5px solid #e5e7eb;
    border-radius: 0.75rem;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s, color 0.15s;

    &:hover:not(:disabled) {
      background: #eff6ff;
      border-color: #93c5fd;
    }

    &:disabled {
      cursor: not-allowed;
    }

    &--selected {
      font-weight: 500;
      color: #1e40af;
      background: #eff6ff;
      border-color: #1d4ed8;

      .quiz__option-letter {
        background: #1d4ed8;
        color: #fff;
      }
    }
  }

  &__option-letter {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1.6rem;
    height: 1.6rem;
    font-size: 0.75rem;
    font-weight: 700;
    color: #374151;
    background: #e5e7eb;
    border-radius: 50%;
    transition: background 0.15s, color 0.15s;
  }

  &__nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 1.75rem;
  }

  &__finish {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  &__unanswered-hint {
    padding: 0;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.85rem;
    font-weight: 500;
    text-decoration: underline;
    color: #b45309;
    background: none;
    border: none;
    cursor: pointer;

    &:hover:not(:disabled) {
      opacity: 0.75;
    }

    &:disabled {
      cursor: not-allowed;
    }
  }

  &__btn-secondary {
    padding: 0.6rem 1.2rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.875rem;
    font-weight: 500;
    color: #374151;
    background: #fff;
    border: 1.5px solid #e5e7eb;
    border-radius: 0.6rem;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:hover:not(:disabled) {
      background: #f9fafb;
      border-color: #d1d5db;
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__btn-primary {
    padding: 0.65rem 1.5rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.9rem;
    font-weight: 500;
    color: #fff;
    background: #1d4ed8;
    border: none;
    border-radius: 0.6rem;
    box-shadow: 0 4px 14px rgba(29, 78, 216, 0.3);
    cursor: pointer;
    transition: background 0.15s, transform 0.15s, box-shadow 0.15s;

    &:hover:not(:disabled) {
      background: #1e40af;
      box-shadow: 0 6px 18px rgba(29, 78, 216, 0.4);
      transform: translateY(-1px);
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  &__btn-submit {
    padding: 0.65rem 1.5rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.9rem;
    font-weight: 500;
    color: #fff;
    background: #16a34a;
    border: none;
    border-radius: 0.6rem;
    box-shadow: 0 4px 14px rgba(22, 163, 74, 0.3);
    cursor: pointer;
    transition: background 0.15s, transform 0.15s;

    &:hover:not(:disabled) {
      background: #15803d;
      transform: translateY(-1px);
    }

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
</style>
