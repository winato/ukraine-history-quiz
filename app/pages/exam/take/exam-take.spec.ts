import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { ExamAttemptSession, ExamTask, ExamVariantSummary, SavedExamAnswer } from '~/api/generated/model'
import ActiveAttemptChoice from '~/components/ActiveAttemptChoice/ActiveAttemptChoice.vue'
import AppHeader from '~/components/AppHeader/AppHeader.vue'
import ConfirmDialog from '~/components/ConfirmDialog/ConfirmDialog.vue'
import ExamAnswerGrid from '~/components/ExamAnswerGrid/ExamAnswerGrid.vue'
import ExamNav from '~/components/ExamNav/ExamNav.vue'
import ExamTaskCard from '~/components/ExamTaskCard/ExamTaskCard.vue'
import ExamTaskControls from '~/components/ExamTaskControls/ExamTaskControls.vue'
import ExamTaskMultiple from '~/components/ExamTaskMultiple/ExamTaskMultiple.vue'
import ExamTaskSingle from '~/components/ExamTaskSingle/ExamTaskSingle.vue'
import ExamTaskStem from '~/components/ExamTaskStem/ExamTaskStem.vue'
import AttemptTimeUpNotice from '~/components/AttemptTimeUpNotice/AttemptTimeUpNotice.vue'
import AttemptTimer from '~/components/AttemptTimer/AttemptTimer.vue'
import ExamTakePage from './index.vue'
import { buildApiError } from '~~/tests/unit/api-error'
import { MATCHING_TASK, SINGLE_TASK } from '~~/tests/unit/exam-task-fixtures'

const TASKS: Array<ExamTask> = [SINGLE_TASK, { ...SINGLE_TASK, number: 2 }, MATCHING_TASK]

const ATTEMPT_ID = 'exam-attempt-1'
// The device clock is deliberately off from the server's: only `expiresAt - serverNow` may matter
const DEVICE_NOW = new Date('2026-03-01T09:57:00.000Z')
const EXAM_DURATION_MILLISECONDS = 3_600_000
const SAVE_DELAY_MILLISECONDS = 600

const buildSession = (savedAnswers: Array<SavedExamAnswer> = []): ExamAttemptSession => ({
  id: ATTEMPT_ID,
  variant: { slug: 'nmt-2026-demo', title: 'НМТ 2026. Демонстраційний варіант', year: 2026 },
  tasks: TASKS,
  savedAnswers,
  startedAt: '2026-03-01T10:00:00.000Z',
  expiresAt: '2026-03-01T11:00:00.000Z',
  serverNow: '2026-03-01T10:00:00.000Z',
})

const attemptSession = ref<ExamAttemptSession | undefined>(undefined)
const isStartError = ref(false)
const startError = ref<{ status: number } | null>(null)
const isStartPending = ref(false)
const isSubmitting = ref(false)
const examVariants = ref<Array<ExamVariantSummary> | undefined>(undefined)
const routeQuery = ref<Record<string, string>>({})
const mockStartExamAttempt = vi.fn()
const mockSaveExamAnswer = vi.fn()
const mockSubmitExamAttempt = vi.fn()
const mockRouterPush = vi.fn()
const mockRouterReplace = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockRouterPush, replace: mockRouterReplace }),
  useRoute: () => ({ query: routeQuery.value }),
}))

vi.mock('~/composables/useExam', () => ({
  useStartExamAttempt: () => ({
    mutate: mockStartExamAttempt,
    data: attemptSession,
    isError: isStartError,
    error: startError,
    isPending: isStartPending,
  }),
  useSaveExamAnswer: () => ({ mutate: mockSaveExamAnswer }),
  useSubmitExamAttempt: () => ({ mutateAsync: mockSubmitExamAttempt, isPending: isSubmitting }),
  useExamVariants: () => ({ data: examVariants }),
}))

vi.stubGlobal('definePageMeta', vi.fn())

enableAutoUnmount(afterEach)

const mountPage = () =>
  mount(ExamTakePage, {
    global: {
      components: {
        ActiveAttemptChoice,
        AppHeader,
        ConfirmDialog,
        ExamAnswerGrid,
        ExamNav,
        ExamTaskCard,
        ExamTaskControls,
        ExamTaskMultiple,
        ExamTaskSingle,
        ExamTaskStem,
        AttemptTimeUpNotice,
        AttemptTimer,
      },
      stubs: {
        Teleport: true,
        ExamImage: true,
      },
    },
  })

const findButton = (wrapper: ReturnType<typeof mountPage>, label: string) => {
  const button = wrapper.findAll('button').find((candidate) => candidate.text() === label)
  if (!button) throw new Error(`No button "${label}"`)
  return button
}

const startSession = async (savedAnswers: Array<SavedExamAnswer> = []): Promise<ReturnType<typeof mountPage>> => {
  const wrapper = mountPage()
  attemptSession.value = buildSession(savedAnswers)
  await flushPromises()
  return wrapper
}

describe('/exam/take', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(DEVICE_NOW)
    attemptSession.value = undefined
    isStartError.value = false
    startError.value = null
    isStartPending.value = false
    isSubmitting.value = false
    examVariants.value = undefined
    routeQuery.value = { variant: 'nmt-2026-demo' }
    mockSubmitExamAttempt.mockResolvedValue({ id: ATTEMPT_ID })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts the variant from the query on mount', () => {
    mountPage()
    expect(mockStartExamAttempt).toHaveBeenCalledWith({ slug: 'nmt-2026-demo', data: {} })
  })

  it('asks to pick a variant when the query has none, without starting', async () => {
    routeQuery.value = {}
    const wrapper = mountPage()
    await flushPromises()
    expect(mockStartExamAttempt).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Такого варіанта тесту немає.')
  })

  it('reports an unknown variant', async () => {
    const wrapper = mountPage()
    isStartError.value = true
    startError.value = buildApiError(404, 'EXAM_VARIANT_NOT_FOUND')
    await flushPromises()
    expect(wrapper.text()).toContain('Такого варіанта тесту немає.')
  })

  it('shows the first task, the navigator and the one-hour timer', async () => {
    const wrapper = await startSession()
    expect(wrapper.text()).toContain('Завдання 1 із 3')
    expect(wrapper.find('h2').text()).toBe('Завдання 1')
    expect(wrapper.findAll('.exam-nav__task')).toHaveLength(3)
    expect(wrapper.find('[role="timer"]').text()).toBe(`${EXAM_DURATION_MILLISECONDS / 60_000}:00`)
  })

  it('restores saved answers of a resumed attempt', async () => {
    const wrapper = await startSession([{ taskNumber: 1, type: 'single', optionIndex: 2 }])
    expect(wrapper.findAll<HTMLInputElement>('input[type="radio"]')[2]?.element.checked).toBe(true)
    expect(wrapper.findAll('.exam-nav__task')[0]?.classes()).toContain('exam-nav__task--answered')
  })

  it('counts an answer in the navigator right away', async () => {
    const wrapper = await startSession()
    expect(wrapper.find('.exam-nav__count').text()).toBe('Відповіді: 0 із 3')
    await wrapper.findAll('input[type="radio"]')[1]!.trigger('change')
    expect(wrapper.find('.exam-nav__count').text()).toBe('Відповіді: 1 із 3')
  })

  it('autosaves an answer after a pause', async () => {
    const wrapper = await startSession()
    await wrapper.findAll('input[type="radio"]')[1]!.trigger('change')
    expect(mockSaveExamAnswer).not.toHaveBeenCalled()

    vi.advanceTimersByTime(SAVE_DELAY_MILLISECONDS)

    expect(mockSaveExamAnswer).toHaveBeenCalledExactlyOnceWith({
      id: ATTEMPT_ID,
      data: { taskNumber: 1, type: 'single', optionIndex: 1 },
    })
  })

  const openLastTask = (wrapper: ReturnType<typeof mountPage>): Promise<void> =>
    wrapper.findAll('.exam-nav__task').at(-1)!.trigger('click')

  it('moves between tasks with the navigator and the controls', async () => {
    const wrapper = await startSession()
    await wrapper.findAll('.exam-nav__task')[2]!.trigger('click')
    expect(wrapper.find('h2').text()).toBe('Завдання 21')

    await findButton(wrapper, 'Назад').trigger('click')
    expect(wrapper.find('h2').text()).toBe('Завдання 2')

    // Task 2 has no answer: blanks are allowed
    await findButton(wrapper, 'Далі').trigger('click')
    expect(wrapper.find('h2').text()).toBe('Завдання 21')
  })

  it('confirms a finish with blanks, then submits only the answered tasks and opens the result', async () => {
    const wrapper = await startSession([{ taskNumber: 21, type: 'matching', optionIndexes: [1, null, null, null] }])
    await wrapper.findAll('input[type="radio"]')[0]!.trigger('change')

    await openLastTask(wrapper)
    await findButton(wrapper, 'Завершити тест').trigger('click')
    expect(wrapper.find('[role="alertdialog"]').text()).toContain('Без повної відповіді: 2, 21.')
    expect(mockSubmitExamAttempt).not.toHaveBeenCalled()

    await wrapper.get('.confirm-dialog__confirm').trigger('click')
    await flushPromises()

    expect(mockSaveExamAnswer).toHaveBeenCalledWith({ id: ATTEMPT_ID, data: { taskNumber: 1, type: 'single', optionIndex: 0 } })
    expect(mockSubmitExamAttempt).toHaveBeenCalledExactlyOnceWith({
      id: ATTEMPT_ID,
      data: {
        answers: [
          { taskNumber: 1, type: 'single', optionIndex: 0 },
          { taskNumber: 21, type: 'matching', optionIndexes: [1, null, null, null] },
        ],
      },
    })
    expect(mockRouterPush).toHaveBeenCalledWith(`/exam/results/${ATTEMPT_ID}`)
  })

  it('keeps the attempt going when the finish is cancelled', async () => {
    const wrapper = await startSession()
    await openLastTask(wrapper)
    await findButton(wrapper, 'Завершити тест').trigger('click')
    await findButton(wrapper, 'Повернутися до завдань').trigger('click')
    expect(wrapper.find('[role="alertdialog"]').exists()).toBe(false)
    expect(mockSubmitExamAttempt).not.toHaveBeenCalled()
  })

  it('locks the tasks and submits automatically at 0:00', async () => {
    const wrapper = await startSession()
    await wrapper.findAll('input[type="radio"]')[3]!.trigger('change')

    vi.advanceTimersByTime(EXAM_DURATION_MILLISECONDS)
    await flushPromises()

    expect(wrapper.text()).toContain('Час вийшов')
    expect(mockSubmitExamAttempt).toHaveBeenCalledExactlyOnceWith({
      id: ATTEMPT_ID,
      data: { answers: [{ taskNumber: 1, type: 'single', optionIndex: 3 }] },
    })
  })

  describe('with an active attempt on another variant', () => {
    const showConflict = async (): Promise<ReturnType<typeof mountPage>> => {
      const wrapper = mountPage()
      isStartError.value = true
      startError.value = buildApiError(409, 'ACTIVE_ATTEMPT_CONFLICT')
      examVariants.value = [
        { slug: 'nmt-2026-demo', title: 'НМТ 2026', year: 2026, taskCount: 30, maxPoints: 54, durationSeconds: 3600 },
        {
          slug: 'nmt-2024-demo',
          title: 'НМТ 2024',
          year: 2024,
          taskCount: 30,
          maxPoints: 54,
          durationSeconds: 3600,
          activeAttemptId: '665f1c2b9a1e4b0012a3b4c5',
        },
      ]
      await flushPromises()
      return wrapper
    }

    it('offers to continue it or finish it', async () => {
      const wrapper = await showConflict()
      expect(wrapper.find('h2').text()).toBe('У вас є незавершений повний тест іншого варіанта')
    })

    it('continues on the active variant', async () => {
      const wrapper = await showConflict()
      await findButton(wrapper, 'Продовжити незавершений').trigger('click')
      expect(mockStartExamAttempt).toHaveBeenLastCalledWith({ slug: 'nmt-2024-demo', data: {} })
      expect(mockRouterReplace).toHaveBeenCalledWith({ query: { variant: 'nmt-2024-demo' } })
    })

    it('finishes it and starts the requested variant', async () => {
      const wrapper = await showConflict()
      await findButton(wrapper, 'Завершити й почати новий').trigger('click')
      expect(mockStartExamAttempt).toHaveBeenLastCalledWith({ slug: 'nmt-2026-demo', data: { finishActiveAttempt: true } })
    })
  })
})
