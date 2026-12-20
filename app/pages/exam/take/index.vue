<template>
  <div class="exam-take">
    <div class="exam-take__bg" />

    <AppHeader max-width="760px">
      <template #left>
        <NuxtLink to="/exam" class="exam-take__back">← Назад</NuxtLink>
      </template>
      <template #right>
        <div class="exam-take__status">
          <span class="exam-take__progress-label">{{ headerLabel }}</span>
          <QuizTimer v-if="remainingSeconds !== null" :remaining-seconds="remainingSeconds" />
        </div>
      </template>
    </AppHeader>

    <main class="exam-take__main">
      <div v-if="isLoading" class="exam-take__skeletons">
        <div class="exam-take__skeleton exam-take__skeleton--nav" />
        <div class="exam-take__skeleton exam-take__skeleton--task" />
      </div>

      <ActiveAttemptChoice
        v-else-if="hasActiveAttemptConflict"
        active-mode="random"
        title="У вас є незавершений повний тест іншого варіанта"
        :is-pending="isStartPending || !activeVariantSlug"
        @continue-active="continueActiveAttempt"
        @finish-active="finishActiveAndStart"
      />

      <div v-else-if="loadErrorText" class="exam-take__error">
        {{ loadErrorText }}
        <NuxtLink to="/exam" class="exam-take__error-link">До вибору варіанта</NuxtLink>
      </div>

      <div v-else-if="currentTask && currentAnswer">
        <QuizTimeUpNotice v-if="isExpired" :has-submit-failed="hasSubmitFailed" @retry="submitAttempt" />

        <ExamNav
          :sections="sections"
          :answer-states="answerStates"
          :current-task-number="currentTask.number"
          :is-disabled="isLocked"
          @select="goToTaskNumber"
        />

        <ExamTaskCard :task="currentTask" :answer="currentAnswer" :is-disabled="isLocked" @answer="setAnswer">
          <ExamTaskControls
            :can-go-back="!isFirstTask"
            :can-go-next="!isLastTask"
            :is-submitting="isSubmitInProgress"
            :has-submit-failed="hasSubmitFailed && !isExpired"
            :is-disabled="isLocked"
            @previous="goToPrevious"
            @next="goToNext"
            @finish="isFinishDialogOpen = true"
            @retry="submitAttempt"
          />
        </ExamTaskCard>
      </div>
    </main>

    <ConfirmDialog
      :is-open="isFinishDialogOpen && !isLocked"
      title="Завершити тест?"
      :message="finishDialogMessage"
      confirm-label="Завершити тест"
      cancel-label="Повернутися до завдань"
      @confirm="confirmFinish"
      @cancel="isFinishDialogOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAttemptSubmit } from '~/composables/useAttemptSubmit'
import { useCountdown } from '~/composables/useCountdown'
import { useExamProgress } from '~/composables/useExamProgress'
import { useExamVariants, useSaveExamAnswer, useStartExamAttempt, useSubmitExamAttempt } from '~/composables/useExam'
import type { ExamAnswer, ExamAttemptSession, ExamAttemptSummary } from '~/api/generated/model'
import { groupExamSections, type ExamSection } from '~/utils/exam'

definePageMeta({ middleware: 'auth', title: 'Повний тест НМТ' })

const ACTIVE_ATTEMPT_ON_OTHER_VARIANT_STATUS = 409
const UNKNOWN_VARIANT_STATUS = 404

const route = useRoute()
const router = useRouter()
const variantSlug = typeof route.query.variant === 'string' ? route.query.variant : undefined

const {
  mutate: startExamAttempt,
  data: attemptSession,
  isError: hasStartFailed,
  error: startError,
  isPending: isStartPending,
} = useStartExamAttempt()
const { mutate: saveExamAnswer } = useSaveExamAnswer()
const { mutateAsync: submitExamAttempt, isPending: isSubmitting } = useSubmitExamAttempt()
const { remainingSeconds, isExpired, start: startCountdown, stop: stopCountdown } = useCountdown()

const hasActiveAttemptConflict = computed(
  (): boolean => hasStartFailed.value && startError.value?.status === ACTIVE_ATTEMPT_ON_OTHER_VARIANT_STATUS,
)
// Only needed to find the variant of the unfinished attempt when the user wants to go back to it
const { data: examVariants } = useExamVariants(hasActiveAttemptConflict)

// Started on the client only: the server creates (or resumes) the attempt, so SSR must not trigger it
onMounted((): void => {
  if (variantSlug) startExamAttempt({ slug: variantSlug, data: {} })
})

const loadErrorText = computed((): string | null => {
  if (!variantSlug || (hasStartFailed.value && startError.value?.status === UNKNOWN_VARIANT_STATUS)) {
    return 'Такого варіанта тесту немає.'
  }
  return hasStartFailed.value ? 'Не вдалося почати тест. Спробуйте ще раз.' : null
})
const isLoading = computed((): boolean => attemptSession.value === undefined && !hasStartFailed.value && Boolean(variantSlug))

const activeVariantSlug = computed(
  (): string | undefined => examVariants.value?.find((variant) => variant.activeAttemptId !== undefined)?.slug,
)

const continueActiveAttempt = async (): Promise<void> => {
  if (!activeVariantSlug.value) return
  startExamAttempt({ slug: activeVariantSlug.value, data: {} })
  // So a reload resumes it instead of asking again
  await router.replace({ query: { variant: activeVariantSlug.value } })
}

const finishActiveAndStart = (): void => {
  if (variantSlug) startExamAttempt({ slug: variantSlug, data: { finishActiveAttempt: true } })
}

const tasks = computed(() => attemptSession.value?.tasks)
const sections = computed((): Array<ExamSection> => groupExamSections(tasks.value ?? []))

const saveAnswer = (answer: ExamAnswer): void => {
  if (!attemptSession.value) return
  // A failed save is not retried: the final submit sends the full snapshot
  saveExamAnswer({ id: attemptSession.value.id, data: answer })
}

const {
  currentTask,
  currentAnswer,
  answerStates,
  incompleteTaskNumbers,
  isFirstTask,
  isLastTask,
  setAnswer: setProgressAnswer,
  restoreAnswers,
  goToTaskNumber,
  goToPrevious,
  goToNext,
  flushPendingSaves,
  toSubmitAnswers,
} = useExamProgress({ tasks, saveAnswer })

const headerLabel = computed((): string => {
  if (hasActiveAttemptConflict.value) return 'Незавершений тест'
  if (loadErrorText.value) return 'Тест недоступний'
  if (!currentTask.value || !tasks.value) return 'Завантаження…'
  return `Завдання ${currentTask.value.number} із ${tasks.value.length}`
})

// `expiresAt - serverNow` cancels the device's clock offset, so 0:00 lands just after the server deadline
const toCountdownMilliseconds = (session: ExamAttemptSession): number =>
  Date.parse(session.expiresAt) - Date.parse(session.serverNow)

watch(
  attemptSession,
  (session: ExamAttemptSession | undefined): void => {
    if (!session) return
    restoreAnswers(session.savedAnswers)
    startCountdown(toCountdownMilliseconds(session))
  },
  { immediate: true },
)

const { isSubmitInProgress, hasSubmitted, hasSubmitFailed, submitAttempt } = useAttemptSubmit({
  attemptId: () => attemptSession.value?.id,
  sendSubmit: (attemptId: string): Promise<ExamAttemptSummary> => {
    // The submit body is the full snapshot; pending autosaves would only race it
    flushPendingSaves()
    return submitExamAttempt({ id: attemptId, data: { answers: toSubmitAnswers() } })
  },
  isSubmitting,
  onSubmitted: async (summary: ExamAttemptSummary): Promise<void> => {
    stopCountdown()
    await router.push(`/exam/results/${summary.id}`)
  },
})

const isLocked = computed((): boolean => isExpired.value || isSubmitInProgress.value || hasSubmitted.value)

const setAnswer = (answer: ExamAnswer): void => {
  if (!isLocked.value) setProgressAnswer(answer)
}

const isFinishDialogOpen = ref(false)

// Blanks are allowed, unlike the quiz: the dialog only makes sure they are deliberate
const finishDialogMessage = computed((): string =>
  incompleteTaskNumbers.value.length === 0
    ? 'Усі завдання мають відповіді. Після завершення змінити їх буде неможливо.'
    : `Без повної відповіді: ${incompleteTaskNumbers.value.join(', ')}. За них буде зараховано лише те, що позначено.`,
)

const confirmFinish = async (): Promise<void> => {
  isFinishDialogOpen.value = false
  await submitAttempt()
}

watch(isExpired, async (hasTimeRunOut: boolean): Promise<void> => {
  if (hasTimeRunOut) await submitAttempt()
})
</script>

<style lang="scss" scoped>
.exam-take {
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
    max-width: 760px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
  }

  &__skeletons {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  &__skeleton {
    border-radius: $radius-xl;

    @include skeleton;

    &--nav {
      height: 9rem;
    }

    &--task {
      height: 22rem;
    }
  }

  &__error {
    @include load-error;
  }

  &__error-link {
    margin-left: 0.5rem;
    font-weight: 500;
    color: inherit;
  }
}
</style>
