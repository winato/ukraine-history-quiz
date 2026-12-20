import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import type { ExamAnswer, ExamTask } from '~/api/generated/model'
import { useExamProgress } from './useExamProgress'

const STEM = [{ kind: 'text' as const, text: 'Умова' }]
const TASKS: Array<ExamTask> = [
  { number: 1, type: 'single', stem: STEM, maxPoints: 1, options: [{ text: 'А' }, { text: 'Б' }, { text: 'В' }, { text: 'Г' }] },
  { number: 21, type: 'matching', stem: STEM, maxPoints: 4, items: ['1', '2', '3', '4'], options: ['А', 'Б', 'В', 'Г', 'Д'] },
  { number: 28, type: 'multiple', stem: STEM, maxPoints: 3, options: ['1', '2', '3', '4', '5', '6', '7'] },
]

const SAVE_DELAY = 600

const setup = () => {
  const saveAnswer = vi.fn()
  const scope = effectScope()
  const progress = scope.run(() => useExamProgress({ tasks: ref(TASKS), saveAnswer, saveDelayMilliseconds: SAVE_DELAY }))
  if (!progress) throw new Error('Composable did not run')
  return { ...progress, saveAnswer, scope }
}

const singleAnswer = (optionIndex: number | null): ExamAnswer => ({ taskNumber: 1, type: 'single', optionIndex })
const matchingAnswer = (optionIndexes: Array<number | null>): ExamAnswer => ({ taskNumber: 21, type: 'matching', optionIndexes })

describe('useExamProgress', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts on the first task with an empty answer of its type', () => {
    const { currentTask, currentAnswer, isFirstTask, incompleteTaskNumbers } = setup()
    expect(currentTask.value?.number).toBe(1)
    expect(currentAnswer.value).toEqual(singleAnswer(null))
    expect(isFirstTask.value).toBe(true)
    expect(incompleteTaskNumbers.value).toEqual([1, 21, 28])
  })

  it('tracks answer states and the incomplete tasks', () => {
    const { setAnswer, answerStates, incompleteTaskNumbers } = setup()
    setAnswer(singleAnswer(2))
    setAnswer(matchingAnswer([1, null, null, null]))

    expect(answerStates.value).toEqual({ 1: 'answered', 21: 'partial', 28: 'empty' })
    expect(incompleteTaskNumbers.value).toEqual([21, 28])
  })

  it('saves a task once after a pause, with its latest answer', () => {
    const { setAnswer, saveAnswer } = setup()
    setAnswer(matchingAnswer([1, null, null, null]))
    vi.advanceTimersByTime(SAVE_DELAY - 100)
    setAnswer(matchingAnswer([1, 2, null, null]))

    vi.advanceTimersByTime(SAVE_DELAY - 100)
    expect(saveAnswer).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)
    expect(saveAnswer).toHaveBeenCalledExactlyOnceWith(matchingAnswer([1, 2, null, null]))
  })

  it('saves pending answers right away when leaving the task', () => {
    const { setAnswer, saveAnswer, goToNext, currentTask } = setup()
    setAnswer(singleAnswer(3))

    goToNext()

    expect(currentTask.value?.number).toBe(21)
    expect(saveAnswer).toHaveBeenCalledExactlyOnceWith(singleAnswer(3))
    vi.advanceTimersByTime(SAVE_DELAY)
    expect(saveAnswer).toHaveBeenCalledOnce()
  })

  it('saves pending answers when the page goes away', () => {
    const { setAnswer, saveAnswer, scope } = setup()
    setAnswer(singleAnswer(0))
    scope.stop()
    expect(saveAnswer).toHaveBeenCalledExactlyOnceWith(singleAnswer(0))
  })

  it('navigates by task number and stops at both ends', () => {
    const { goToTaskNumber, goToNext, goToPrevious, currentTask, isLastTask } = setup()
    goToTaskNumber(28)
    expect(isLastTask.value).toBe(true)
    goToNext()
    expect(currentTask.value?.number).toBe(28)
    goToPrevious()
    goToPrevious()
    goToPrevious()
    expect(currentTask.value?.number).toBe(1)
  })

  it('restores saved answers and submits only the non-empty ones', () => {
    const { restoreAnswers, toSubmitAnswers, currentAnswer, setAnswer } = setup()
    restoreAnswers([singleAnswer(1), matchingAnswer([null, null, null, null])])

    expect(currentAnswer.value).toEqual(singleAnswer(1))
    setAnswer({ taskNumber: 28, type: 'multiple', markedOptionIndexes: [2] })
    expect(toSubmitAnswers()).toEqual([singleAnswer(1), { taskNumber: 28, type: 'multiple', markedOptionIndexes: [2] }])
  })
})
