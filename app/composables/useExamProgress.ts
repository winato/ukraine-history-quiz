import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { ExamAnswer, ExamTask, SavedExamAnswer } from '~/api/generated/model'
import { createEmptyExamAnswer, getExamAnswerState, type ExamAnswerState } from '~/utils/exam'

/** Grid clicks come in bursts: one save per task after a pause instead of one per click. */
const DEFAULT_SAVE_DELAY_MILLISECONDS = 600

export interface ExamProgressOptions {
  readonly tasks: Ref<ReadonlyArray<ExamTask> | undefined>
  /** Sends one task's answer to the server (autosave); failures are left to the caller. */
  readonly saveAnswer: (answer: ExamAnswer) => void
  readonly saveDelayMilliseconds?: number
}

export interface ExamProgress {
  readonly currentTaskIndex: Ref<number>
  readonly currentTask: ComputedRef<ExamTask | undefined>
  /** The current task's answer, or an empty one: task components always get a full answer shape. */
  readonly currentAnswer: ComputedRef<ExamAnswer | undefined>
  readonly answerStates: ComputedRef<Readonly<Record<number, ExamAnswerState>>>
  /** Tasks not fully answered (empty or partial), in task order: the confirm dialog lists them. */
  readonly incompleteTaskNumbers: ComputedRef<Array<number>>
  readonly isFirstTask: ComputedRef<boolean>
  readonly isLastTask: ComputedRef<boolean>
  readonly setAnswer: (answer: ExamAnswer) => void
  readonly restoreAnswers: (savedAnswers: ReadonlyArray<SavedExamAnswer>) => void
  readonly goToTaskNumber: (taskNumber: number) => void
  readonly goToPrevious: () => void
  readonly goToNext: () => void
  /** Saves every answer still waiting for its debounce, right away. */
  readonly flushPendingSaves: () => void
  /** Every answer with something picked; the server scores the other tasks 0. */
  readonly toSubmitAnswers: () => Array<ExamAnswer>
}

type SaveTimers = Readonly<Record<number, ReturnType<typeof setTimeout>>>

const withoutTaskNumber = <Value>(valuesByTaskNumber: Readonly<Record<number, Value>>, taskNumber: number): Record<number, Value> =>
  Object.fromEntries(Object.entries(valuesByTaskNumber).filter(([storedTaskNumber]) => Number(storedTaskNumber) !== taskNumber))

/**
 * Client-side state of an exam attempt: the task on screen, the answers by task number and their autosave.
 * Starting, the timer and submitting stay with the page.
 */
export const useExamProgress = ({
  tasks,
  saveAnswer,
  saveDelayMilliseconds = DEFAULT_SAVE_DELAY_MILLISECONDS,
}: ExamProgressOptions): ExamProgress => {
  const currentTaskIndex = ref(0)
  const answersByTaskNumber = ref<Readonly<Record<number, ExamAnswer>>>({})
  const saveTimers = shallowRef<SaveTimers>({})

  const currentTask = computed((): ExamTask | undefined => tasks.value?.[currentTaskIndex.value])
  const currentAnswer = computed((): ExamAnswer | undefined =>
    currentTask.value && (answersByTaskNumber.value[currentTask.value.number] ?? createEmptyExamAnswer(currentTask.value)),
  )

  const answerStates = computed(
    (): Readonly<Record<number, ExamAnswerState>> =>
      Object.fromEntries(
        (tasks.value ?? []).map((task) => [task.number, getExamAnswerState(answersByTaskNumber.value[task.number])]),
      ),
  )
  const incompleteTaskNumbers = computed((): Array<number> =>
    (tasks.value ?? []).map((task) => task.number).filter((taskNumber) => answerStates.value[taskNumber] !== 'answered'),
  )

  const isFirstTask = computed((): boolean => currentTaskIndex.value === 0)
  const isLastTask = computed((): boolean => currentTaskIndex.value === (tasks.value?.length ?? 0) - 1)

  const saveNow = (taskNumber: number): void => {
    const pendingTimer = saveTimers.value[taskNumber]
    if (pendingTimer !== undefined) clearTimeout(pendingTimer)
    saveTimers.value = withoutTaskNumber(saveTimers.value, taskNumber)
    const answer = answersByTaskNumber.value[taskNumber]
    if (answer) saveAnswer(answer)
  }

  const setAnswer = (answer: ExamAnswer): void => {
    answersByTaskNumber.value = { ...answersByTaskNumber.value, [answer.taskNumber]: answer }
    const pendingTimer = saveTimers.value[answer.taskNumber]
    if (pendingTimer !== undefined) clearTimeout(pendingTimer)
    saveTimers.value = {
      ...saveTimers.value,
      [answer.taskNumber]: setTimeout(() => saveNow(answer.taskNumber), saveDelayMilliseconds),
    }
  }

  const flushPendingSaves = (): void => {
    Object.keys(saveTimers.value).forEach((taskNumber) => saveNow(Number(taskNumber)))
  }

  const restoreAnswers = (savedAnswers: ReadonlyArray<SavedExamAnswer>): void => {
    answersByTaskNumber.value = Object.fromEntries(savedAnswers.map((savedAnswer) => [savedAnswer.taskNumber, savedAnswer]))
  }

  const goToTaskIndex = (taskIndex: number): void => {
    // Leaving a task is a natural checkpoint: its answer shouldn't wait for the debounce
    flushPendingSaves()
    currentTaskIndex.value = taskIndex
  }

  const goToTaskNumber = (taskNumber: number): void => {
    const taskIndex = tasks.value?.findIndex((task) => task.number === taskNumber) ?? -1
    if (taskIndex !== -1) goToTaskIndex(taskIndex)
  }

  const goToPrevious = (): void => {
    if (!isFirstTask.value) goToTaskIndex(currentTaskIndex.value - 1)
  }

  const goToNext = (): void => {
    if (!isLastTask.value) goToTaskIndex(currentTaskIndex.value + 1)
  }

  const toSubmitAnswers = (): Array<ExamAnswer> =>
    Object.values(answersByTaskNumber.value).filter((answer) => getExamAnswerState(answer) !== 'empty')

  // Leaving the page (back link, closing the attempt) still saves what was picked last
  onScopeDispose(flushPendingSaves)

  return {
    currentTaskIndex,
    currentTask,
    currentAnswer,
    answerStates,
    incompleteTaskNumbers,
    isFirstTask,
    isLastTask,
    setAnswer,
    restoreAnswers,
    goToTaskNumber,
    goToPrevious,
    goToNext,
    flushPendingSaves,
    toSubmitAnswers,
  }
}
