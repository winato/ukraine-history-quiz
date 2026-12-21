<template>
  <div class="exam-take">
    <div class="exam-take__bg" />

    <AppHeader max-width="760px" back-to="/exam" back-label="Назад">
      <template #right>
        <div class="exam-take__status">
          <span class="exam-take__progress-label">{{ headerLabel }}</span>
          <AttemptTimer v-if="remainingSeconds !== null" :remaining-seconds="remainingSeconds" />
        </div>
      </template>
    </AppHeader>

    <main class="exam-take__main">
      <div v-if="startState.kind === 'loading'" class="exam-take__skeletons">
        <div class="exam-take__skeleton exam-take__skeleton--nav" />
        <div class="exam-take__skeleton exam-take__skeleton--task" />
      </div>

      <ActiveAttemptChoice
        v-else-if="startState.kind === 'conflict'"
        title="У вас є незавершений повний тест іншого варіанта"
        :is-pending="isChoiceDisabled"
        @continue-active="continueActiveAttempt"
        @finish-active="finishActiveAndStart"
      />

      <div v-else-if="loadErrorText" class="exam-take__error">
        {{ loadErrorText }}
        <NuxtLink to="/exam" class="exam-take__error-link">До вибору варіанта</NuxtLink>
      </div>

      <div v-else-if="currentTask && currentAnswer">
        <AttemptTimeUpNotice v-if="isExpired" :has-submit-failed="hasSubmitFailed" @retry="submitAttempt" />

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
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useExamProgress } from '~/composables/useExamProgress'
import { useSaveExamAnswer, useSubmitExamAttempt } from '~/composables/useExam'
import { useExamStart } from '~/composables/useExamStart'
import { useTimedAttempt } from '~/composables/useTimedAttempt'
import type { ExamAnswer, ExamAttemptSummary } from '~/api/generated/model'
import { groupExamSections, type ExamSection } from '~/utils/exam'

definePageMeta({ middleware: 'auth', title: 'Повний тест НМТ' })

const route = useRoute()
const variantSlug = typeof route.query.variant === 'string' ? route.query.variant : undefined

const { startState, attemptSession, isChoiceDisabled, continueActiveAttempt, finishActiveAndStart } =
  useExamStart(variantSlug)
const { mutate: saveExamAnswer } = useSaveExamAnswer()
const { mutateAsync: submitExamAttempt, isPending: isSubmitting } = useSubmitExamAttempt()

const loadErrorText = computed((): string | null => {
  if (startState.value.kind === 'unknownVariant') return 'Такого варіанта тесту немає.'
  return startState.value.kind === 'error' ? 'Не вдалося почати тест. Спробуйте ще раз.' : null
})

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
  if (startState.value.kind === 'conflict') return 'Незавершений тест'
  if (loadErrorText.value) return 'Тест недоступний'
  if (!currentTask.value || !tasks.value) return 'Завантаження…'
  return `Завдання ${currentTask.value.number} із ${tasks.value.length}`
})

const { remainingSeconds, isExpired, isLocked, isSubmitInProgress, hasSubmitFailed, submitAttempt } =
  useTimedAttempt({
    session: attemptSession,
    restoreAnswers,
    sendSubmit: (attemptId: string): Promise<ExamAttemptSummary> => {
      // The submit body is the full snapshot; pending autosaves would only race it
      flushPendingSaves()
      return submitExamAttempt({ id: attemptId, data: { answers: toSubmitAnswers() } })
    },
    isSubmitting,
    toResultPath: (summary: ExamAttemptSummary): string => `/exam/results/${summary.id}`,
  })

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
</script>

<style lang="scss" scoped>
.exam-take {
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
    max-width: 760px;
    margin: 0 auto;
    padding: 2rem 1.5rem;
  }

  &__skeletons {
    @include skeleton-stack(1rem);
  }

  &__skeleton {
    @include skeleton-block($radius-xl);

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
