import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref } from 'vue'
import type { QuestionResponse, SavedAnswer, TestAttemptSession } from '~/api/generated/model'
import ActiveAttemptChoice from '~/components/ActiveAttemptChoice/ActiveAttemptChoice.vue'
import AppHeader from '~/components/AppHeader/AppHeader.vue'
import GuestRegisterPrompt from '~/components/GuestRegisterPrompt/GuestRegisterPrompt.vue'
import QuizNav from '~/components/QuizNav/QuizNav.vue'
import QuizQuestionCard from '~/components/QuizQuestionCard/QuizQuestionCard.vue'
import AttemptTimeUpNotice from '~/components/AttemptTimeUpNotice/AttemptTimeUpNotice.vue'
import AttemptTimer from '~/components/AttemptTimer/AttemptTimer.vue'
import QuizTrack from '~/components/QuizTrack/QuizTrack.vue'
import QuizTakePage from './index.vue'
import { buildApiError } from '~~/tests/unit/api-error'

const QUESTIONS: Array<QuestionResponse> = [
  {
    id: 'q1',
    text: 'Коли Україна проголосила незалежність?',
    difficulty: 'easy',
    category: 'НМТ 2026 Варіант 1',
    options: [{ text: '1989' }, { text: '1991' }, { text: '1993' }, { text: '1995' }],
  },
  {
    id: 'q2',
    text: 'Яка столиця України?',
    difficulty: 'medium',
    category: 'НМТ 2026 Варіант 1',
    options: [{ text: 'Львів' }, { text: 'Харків' }, { text: 'Київ' }, { text: 'Одеса' }],
  },
]

const THREE_QUESTIONS: Array<QuestionResponse> = [
  ...QUESTIONS,
  {
    id: 'q3',
    text: 'Хто був першим президентом України?',
    difficulty: 'hard',
    category: 'НМТ 2026 Варіант 1',
    options: [{ text: 'Кравчук' }, { text: 'Кучма' }, { text: 'Ющенко' }, { text: 'Янукович' }],
  },
]

const ATTEMPT_ID = 'attempt-1'
// The device clock is deliberately off from the server's: only `expiresAt - serverNow` may matter
const DEVICE_NOW = new Date('2026-03-01T09:57:00.000Z')
const ATTEMPT_DURATION_MILLISECONDS = 600_000

const buildAttemptSession = (
  questions: Array<QuestionResponse>,
  savedAnswers: Array<SavedAnswer> = [],
): TestAttemptSession => ({
  id: ATTEMPT_ID,
  questions,
  savedAnswers,
  mode: 'random',
  startedAt: '2026-03-01T10:00:00.000Z',
  expiresAt: '2026-03-01T10:10:00.000Z',
  serverNow: '2026-03-01T10:00:00.000Z',
})

const attemptSession = ref<TestAttemptSession | undefined>(undefined)
const isError = ref(false)
const startError = ref<unknown>(null)
const isSubmitting = ref(false)
const authStatus = ref<'authenticated' | 'unauthenticated'>('authenticated')
const mockCreateGuestSession = vi.fn()
const mockStartTestAttempt = vi.fn()
const mockSaveTestAnswer = vi.fn()
const mockSubmitTest = vi.fn()

const setQuestions = (questions: Array<QuestionResponse> | undefined): void => {
  attemptSession.value = questions ? buildAttemptSession(questions) : undefined
}
const mockRouterPush = vi.fn()
const mockRouterReplace = vi.fn()
const isStartPending = ref(false)
const guestSessionIsError = ref(false)
const guestSessionError = ref<unknown>(null)

const routeQuery = ref<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockRouterPush, replace: mockRouterReplace }),
  useRoute: () => ({ query: routeQuery.value }),
}))

vi.mock('~/composables/useQuiz', () => ({
  useStartTestAttempt: () => ({
    mutate: mockStartTestAttempt,
    data: attemptSession,
    isError,
    error: startError,
    isPending: isStartPending,
  }),
  useCreateGuestSession: () => ({
    mutateAsync: mockCreateGuestSession,
    isError: guestSessionIsError,
    error: guestSessionError,
  }),
  useSaveTestAnswer: () => ({ mutate: mockSaveTestAnswer }),
  useSubmitTest: () => ({ mutateAsync: mockSubmitTest, isPending: isSubmitting }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('useAuth', () => ({ status: authStatus }))

// Pages left mounted keep watching the shared session ref and would start their own countdowns
enableAutoUnmount(afterEach)

const mountPage = () =>
  mount(QuizTakePage, {
    global: {
      components: { ActiveAttemptChoice, AppHeader, GuestRegisterPrompt, QuizNav, QuizQuestionCard, AttemptTimeUpNotice, AttemptTimer, QuizTrack },
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      },
    },
  })

const clickTrackSegment = async (wrapper: ReturnType<typeof mountPage>, questionIndex: number): Promise<void> => {
  await wrapper.findAll('.quiz-track__segment')[questionIndex]?.trigger('click')
}

const selectOptionAndAdvance = async (wrapper: ReturnType<typeof mountPage>, optionIndex: number): Promise<void> => {
  await wrapper.findAll('.quiz-question-card__option')[optionIndex]?.trigger('click')
  await wrapper.find('.quiz-nav__next').trigger('click')
}

describe('QuizTakePage', () => {
  beforeEach(() => {
    // Not setTimeout/setImmediate: flushPromises relies on them
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(DEVICE_NOW)
    vi.clearAllMocks()
    setQuestions(QUESTIONS)
    isError.value = false
    startError.value = null
    guestSessionIsError.value = false
    guestSessionError.value = null
    authStatus.value = 'authenticated'
    routeQuery.value = {}
    mockCreateGuestSession.mockResolvedValue({ expiresAt: '2026-03-08T10:00:00.000Z' })
    isSubmitting.value = false
    mockSubmitTest.mockResolvedValue({ id: 'attempt-1' })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts or resumes a random attempt on mount', () => {
    mountPage()
    expect(mockStartTestAttempt).toHaveBeenCalledExactlyOnceWith({ data: { mode: 'random' } })
  })

  describe('with an active attempt in the other mode (409)', () => {
    beforeEach(() => {
      routeQuery.value = { mode: 'mistakes' }
      setQuestions(undefined)
      isError.value = true
      startError.value = buildApiError(409, 'ACTIVE_ATTEMPT_CONFLICT')
      isStartPending.value = false
    })

    const clickChoice = async (wrapper: ReturnType<typeof mountPage>, label: string): Promise<void> => {
      const button = wrapper.findAll('.active-attempt-choice button').find((candidate) => candidate.text() === label)
      await button?.trigger('click')
    }

    it('asks what to do instead of showing a load error', () => {
      const wrapper = mountPage()
      expect(wrapper.find('.active-attempt-choice h2').text()).toBe('У вас є незавершений тест')
      expect(wrapper.find('.quiz__error').exists()).toBe(false)
      expect(wrapper.find('.quiz__progress-label').text()).toBe('Незавершений тест')
    })

    it('resumes the active attempt without a mode and updates the URL to its mode', async () => {
      const wrapper = mountPage()
      mockStartTestAttempt.mockClear()

      await clickChoice(wrapper, 'Продовжити незавершений')

      expect(mockStartTestAttempt).toHaveBeenCalledExactlyOnceWith({ data: {} }, expect.any(Object))
      const [, { onSuccess }] = mockStartTestAttempt.mock.calls[0]!
      await onSuccess(buildAttemptSession(QUESTIONS))
      expect(mockRouterReplace).toHaveBeenCalledWith({ query: {} })
    })

    it('finishes the active attempt and starts the requested mode', async () => {
      const wrapper = mountPage()
      mockStartTestAttempt.mockClear()

      await clickChoice(wrapper, 'Завершити й почати новий')

      expect(mockStartTestAttempt).toHaveBeenCalledExactlyOnceWith({
        data: { mode: 'mistakes', finishActiveAttempt: true },
      })
    })
  })

  describe('mistakes mode', () => {
    it('passes the mode from the route query to start', () => {
      routeQuery.value = { mode: 'mistakes' }
      mountPage()
      expect(mockStartTestAttempt).toHaveBeenCalledExactlyOnceWith({ data: { mode: 'mistakes' } })
    })

    it('falls back to random for an unknown mode', () => {
      routeQuery.value = { mode: 'hardest' }
      mountPage()
      expect(mockStartTestAttempt).toHaveBeenCalledExactlyOnceWith({ data: { mode: 'random' } })
    })

    it('labels the header from the session mode', () => {
      attemptSession.value = { ...buildAttemptSession(QUESTIONS), mode: 'mistakes' }
      const wrapper = mountPage()
      expect(wrapper.find('.quiz__progress-label').text()).toBe(`Помилки · Питання 1 із ${QUESTIONS.length}`)
    })

    it('explains a 422 (no mistakes left) and links back to the dashboard', () => {
      routeQuery.value = { mode: 'mistakes' }
      setQuestions(undefined)
      isError.value = true
      startError.value = buildApiError(422, 'NO_MISTAKES')
      const wrapper = mountPage()

      expect(wrapper.find('.quiz__notice-text').text()).toContain('Помилок немає')
      expect(wrapper.find('.quiz__notice-link').attributes('href')).toBe('/quiz')
      expect(wrapper.find('.quiz__error').exists()).toBe(false)
    })
  })

  it('does not create a guest session for a signed-in user and shows the back link', () => {
    const wrapper = mountPage()
    expect(mockCreateGuestSession).not.toHaveBeenCalled()
    expect(wrapper.find('.app-header__back').attributes('href')).toBe('/quiz')
  })

  describe('as a guest', () => {
    beforeEach(() => {
      authStatus.value = 'unauthenticated'
      setQuestions(undefined)
    })

    it('creates the guest session before starting the attempt', async () => {
      const callOrder: Array<string> = []
      mockCreateGuestSession.mockImplementation(async () => callOrder.push('session'))
      mockStartTestAttempt.mockImplementation(() => callOrder.push('start'))
      mountPage()
      await flushPromises()

      expect(callOrder).toEqual(['session', 'start'])
    })

    it('hides the back link', () => {
      setQuestions(QUESTIONS)
      const wrapper = mountPage()
      expect(wrapper.find('.app-header__back').exists()).toBe(false)
    })

    it('still starts the attempt when the session call answers ALREADY_SIGNED_IN', async () => {
      mockCreateGuestSession.mockRejectedValue(buildApiError(409, 'ALREADY_SIGNED_IN'))
      mountPage()
      await flushPromises()

      expect(mockStartTestAttempt).toHaveBeenCalledOnce()
    })

    it('does not start the attempt when the session call fails otherwise', async () => {
      mockCreateGuestSession.mockRejectedValue({ status: 500 })
      guestSessionIsError.value = true
      guestSessionError.value = { status: 500 }
      const wrapper = mountPage()
      await flushPromises()

      expect(mockStartTestAttempt).not.toHaveBeenCalled()
      expect(wrapper.find('.quiz__error').exists()).toBe(true)
      expect(wrapper.find('.guest-prompt').exists()).toBe(false)
      expect(wrapper.find('.quiz__progress-label').text()).toBe('Тест недоступний')
    })

    it('tells a guest who already took the test to register on 403, with a state label in the header', async () => {
      isError.value = true
      startError.value = buildApiError(403, 'GUEST_LIMIT_REACHED', 'Зареєструйтесь, щоб продовжити')
      const wrapper = mountPage()
      await flushPromises()

      expect(wrapper.find('.guest-prompt__title').text()).toBe('Ви вже пройшли пробний тест')
      expect(wrapper.find('.guest-prompt__text').text()).toBe(
        'Без реєстрації тест можна пройти лише один раз. Зареєструйтесь або увійдіть, щоб проходити тести далі й бачити свій прогрес.',
      )
      expect(wrapper.find('.quiz__progress-label').text()).toBe('Пробний тест')
      expect(wrapper.find('.quiz__error').exists()).toBe(false)
    })

    it('shows the too-many-attempts prompt with the server message when the session answers 429', async () => {
      mockCreateGuestSession.mockRejectedValue(buildApiError(429, 'TOO_MANY_REQUESTS'))
      guestSessionIsError.value = true
      guestSessionError.value = buildApiError(429, 'TOO_MANY_REQUESTS', 'Забагато запитів, спробуйте пізніше')
      const wrapper = mountPage()
      await flushPromises()

      expect(wrapper.find('.guest-prompt__title').text()).toBe('Забагато спроб')
      expect(wrapper.find('.guest-prompt__text').text()).toBe('Забагато запитів, спробуйте пізніше')
      expect(mockStartTestAttempt).not.toHaveBeenCalled()
    })

    it('falls back to a default text when the 429 has no message', async () => {
      mockCreateGuestSession.mockRejectedValue(buildApiError(429, 'TOO_MANY_REQUESTS'))
      guestSessionIsError.value = true
      guestSessionError.value = { status: 429, data: { statusCode: 429, data: { code: 'TOO_MANY_REQUESTS' } } }
      const wrapper = mountPage()
      await flushPromises()

      expect(wrapper.find('.guest-prompt__text').text()).toBe('Спробуйте пізніше або зареєструйтесь.')
    })
  })

  it('restores the saved answers of a resumed attempt', () => {
    attemptSession.value = buildAttemptSession(QUESTIONS, [
      { questionId: 'q1', selectedOptionIndex: 2 },
      { questionId: 'q2', selectedOptionIndex: null },
    ])
    const wrapper = mountPage()

    expect(wrapper.findAll('.quiz-question-card__option')[2]?.classes()).toContain('quiz-question-card__option--selected')
    const trackSegments = wrapper.findAll('.quiz-track__segment')
    expect(trackSegments[0]?.classes()).toContain('quiz-track__segment--answered')
    expect(trackSegments[1]?.classes()).toContain('quiz-track__segment--unanswered')
  })

  it('saves each selection to the attempt', async () => {
    const wrapper = mountPage()
    await wrapper.findAll('.quiz-question-card__option')[1]?.trigger('click')
    await wrapper.findAll('.quiz-question-card__option')[3]?.trigger('click')

    expect(mockSaveTestAnswer.mock.calls).toEqual([
      [{ id: ATTEMPT_ID, data: { questionId: 'q1', selectedOptionIndex: 1 } }],
      [{ id: ATTEMPT_ID, data: { questionId: 'q1', selectedOptionIndex: 3 } }],
    ])
  })

  it('renders skeletons while loading', () => {
    setQuestions(undefined)
    const wrapper = mountPage()
    expect(wrapper.findAll('.quiz__skeleton--option')).toHaveLength(4)
    expect(wrapper.find('.quiz-question-card').exists()).toBe(false)
  })

  it('renders an error block when questions fail to load', () => {
    isError.value = true
    const wrapper = mountPage()
    expect(wrapper.find('.quiz__error').exists()).toBe(true)
  })

  it('shows a loading label instead of a question number while questions are unknown', () => {
    setQuestions(undefined)
    const wrapper = mountPage()
    expect(wrapper.find('.quiz__progress-label').text()).toBe('Завантаження…')
  })

  it('renders the progress label', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.quiz__progress-label').text()).toBe('Питання 1 із 2')
  })

  it('renders the first question with its meta', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.quiz-question-card__question').text()).toBe('Коли Україна проголосила незалежність?')
    expect(wrapper.find('.quiz-question-card__category').text()).toBe('НМТ 2026 Варіант 1')
    expect(wrapper.find('.quiz-question-card__difficulty').classes()).toContain('quiz-question-card__difficulty--easy')
  })

  it('renders four answer options with Ukrainian letters', () => {
    const wrapper = mountPage()
    const optionLetters = wrapper.findAll('.quiz-question-card__option-letter').map((letter) => letter.text())
    expect(optionLetters).toEqual(['А', 'Б', 'В', 'Г'])
  })

  it('renders progress track segments for each question', () => {
    const wrapper = mountPage()
    const trackSegments = wrapper.findAll('.quiz-track__segment')
    expect(trackSegments).toHaveLength(2)
    expect(trackSegments[0]?.classes()).toEqual(
      expect.arrayContaining(['quiz-track__segment--active', 'quiz-track__segment--unanswered']),
    )
    expect(trackSegments[1]?.classes()).toContain('quiz-track__segment--unanswered')
  })

  it('marks a segment as answered once its question has a selection', async () => {
    const wrapper = mountPage()
    await wrapper.find('.quiz-question-card__option').trigger('click')

    expect(wrapper.findAll('.quiz-track__segment')[0]?.classes()).toContain('quiz-track__segment--answered')
  })

  it('opens the clicked question, even an unanswered one ahead', async () => {
    const wrapper = mountPage()
    await clickTrackSegment(wrapper, 1)

    expect(wrapper.find('.quiz-question-card__question').text()).toBe('Яка столиця України?')
    expect(wrapper.find('.quiz__progress-label').text()).toBe('Питання 2 із 2')
    expect(wrapper.findAll('.quiz-track__segment')[1]?.classes()).toContain('quiz-track__segment--active')
  })

  it('shows the current selection of a question opened from the track', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 3)
    await clickTrackSegment(wrapper, 0)

    expect(wrapper.find('.quiz-question-card__question').text()).toBe('Коли Україна проголосила незалежність?')
    expect(wrapper.findAll('.quiz-question-card__option')[3]?.classes()).toContain('quiz-question-card__option--selected')
  })

  it('keeps submit disabled on the last question while an earlier one is unanswered', async () => {
    setQuestions(THREE_QUESTIONS)
    const wrapper = mountPage()
    await clickTrackSegment(wrapper, 2)
    await wrapper.findAll('.quiz-question-card__option')[0]?.trigger('click')

    expect(wrapper.find('.quiz-nav__submit').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.quiz-nav__unanswered-hint').text()).toBe('Без відповіді: 2')
  })

  it('jumps to the first unanswered question from the hint', async () => {
    setQuestions(THREE_QUESTIONS)
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 0)
    await clickTrackSegment(wrapper, 2)
    await wrapper.find('.quiz-nav__unanswered-hint').trigger('click')

    expect(wrapper.find('.quiz-question-card__question').text()).toBe('Яка столиця України?')
  })

  it('hides the hint and enables submit once every question is answered', async () => {
    const wrapper = mountPage()
    await clickTrackSegment(wrapper, 1)
    await wrapper.findAll('.quiz-question-card__option')[2]?.trigger('click')
    expect(wrapper.find('.quiz-nav__submit').attributes('disabled')).toBeDefined()

    await clickTrackSegment(wrapper, 0)
    await wrapper.findAll('.quiz-question-card__option')[1]?.trigger('click')
    await clickTrackSegment(wrapper, 1)

    expect(wrapper.find('.quiz-nav__unanswered-hint').exists()).toBe(false)
    expect(wrapper.find('.quiz-nav__submit').attributes('disabled')).toBeUndefined()
  })

  it('never submits while a question is unanswered', async () => {
    const wrapper = mountPage()
    await clickTrackSegment(wrapper, 1)
    await wrapper.findAll('.quiz-question-card__option')[2]?.trigger('click')
    await wrapper.find('.quiz-nav__submit').trigger('click')
    await flushPromises()

    expect(mockSubmitTest).not.toHaveBeenCalled()
  })

  it('submits the changed selection after revisiting a question via the track', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 0)
    await wrapper.findAll('.quiz-question-card__option')[2]?.trigger('click')
    await clickTrackSegment(wrapper, 0)
    await wrapper.findAll('.quiz-question-card__option')[3]?.trigger('click')
    await clickTrackSegment(wrapper, 1)
    await wrapper.find('.quiz-nav__submit').trigger('click')
    await flushPromises()

    expect(mockSubmitTest).toHaveBeenCalledWith({
      id: ATTEMPT_ID,
      data: {
        answers: [
          { questionId: 'q1', selectedOptionIndex: 3 },
          { questionId: 'q2', selectedOptionIndex: 2 },
        ],
      },
    })
  })

  it('does not render the back button on the first question', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.quiz-nav__previous').exists()).toBe(false)
  })

  it('disables next button until an answer is selected', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.quiz-nav__next').attributes('disabled')).toBeDefined()
  })

  it('marks selected option with --selected modifier', async () => {
    const wrapper = mountPage()
    const firstOption = wrapper.find('.quiz-question-card__option')
    await firstOption.trigger('click')

    expect(firstOption.classes()).toContain('quiz-question-card__option--selected')
  })

  it('enables next button after selecting an answer', async () => {
    const wrapper = mountPage()
    await wrapper.find('.quiz-question-card__option').trigger('click')

    expect(wrapper.find('.quiz-nav__next').attributes('disabled')).toBeUndefined()
  })

  it('advances to the next question and updates progress', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)

    expect(wrapper.find('.quiz-question-card__question').text()).toBe('Яка столиця України?')
    expect(wrapper.find('.quiz__progress-label').text()).toBe('Питання 2 із 2')
    expect(wrapper.findAll('.quiz-track__segment')[0]?.classes()).toContain('quiz-track__segment--answered')
  })

  it('shows the submit button on the last question', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)

    expect(wrapper.find('.quiz-nav__next').exists()).toBe(false)
    expect(wrapper.find('.quiz-nav__submit').text()).toBe('Завершити тест')
    expect(wrapper.find('.quiz-nav__submit').attributes('disabled')).toBeDefined()
  })

  it('goes back to the previous question and keeps its answer selected', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)
    await wrapper.find('.quiz-nav__previous').trigger('click')

    expect(wrapper.find('.quiz-question-card__question').text()).toBe('Коли Україна проголосила незалежність?')
    expect(wrapper.findAll('.quiz-question-card__option')[1]?.classes()).toContain('quiz-question-card__option--selected')
  })

  it('submits all answers and navigates to the results page', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)
    await wrapper.findAll('.quiz-question-card__option')[2]?.trigger('click')
    await wrapper.find('.quiz-nav__submit').trigger('click')
    await flushPromises()

    expect(mockSubmitTest).toHaveBeenCalledWith({
      id: ATTEMPT_ID,
      data: {
        answers: [
          { questionId: 'q1', selectedOptionIndex: 1 },
          { questionId: 'q2', selectedOptionIndex: 2 },
        ],
      },
    })
    expect(mockRouterPush).toHaveBeenCalledWith('/quiz/results/attempt-1')
  })

  it('shows a pending label and disables submit while submitting', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)
    await wrapper.findAll('.quiz-question-card__option')[2]?.trigger('click')
    isSubmitting.value = true
    await wrapper.vm.$nextTick()

    const submitButton = wrapper.find('.quiz-nav__submit')
    expect(submitButton.text()).toBe('Відправляємо…')
    expect(submitButton.attributes('disabled')).toBeDefined()
  })

  describe('timer', () => {
    const timerText = (wrapper: ReturnType<typeof mountPage>): string => wrapper.find('.attempt-timer__time').text()

    const answerFirstQuestion = async (wrapper: ReturnType<typeof mountPage>): Promise<void> => {
      await wrapper.findAll('.quiz-question-card__option')[1]?.trigger('click')
    }

    const answerBothQuestions = async (wrapper: ReturnType<typeof mountPage>): Promise<void> => {
      await selectOptionAndAdvance(wrapper, 1)
      await wrapper.findAll('.quiz-question-card__option')[2]?.trigger('click')
    }

    const runOutOfTime = async (wrapper: ReturnType<typeof mountPage>): Promise<void> => {
      vi.advanceTimersByTime(ATTEMPT_DURATION_MILLISECONDS)
      await flushPromises()
      await wrapper.vm.$nextTick()
    }

    const buildDeferredSubmit = () => {
      const deferred: { resolve: (submitResult: { id: string }) => void } = { resolve: () => undefined }
      mockSubmitTest.mockImplementationOnce(
        () => new Promise((resolve) => {
          deferred.resolve = resolve
        }),
      )
      return deferred
    }

    it('is not shown while the questions load', () => {
      setQuestions(undefined)
      const wrapper = mountPage()
      expect(wrapper.find('.attempt-timer').exists()).toBe(false)
    })

    it('starts at the server\'s remaining time once the attempt arrives', () => {
      const wrapper = mountPage()
      expect(timerText(wrapper)).toBe('10:00')
      expect(wrapper.find('.attempt-timer').classes()).toContain('attempt-timer--normal')
    })

    it('counts the server\'s remaining time from when the attempt arrives', async () => {
      setQuestions(undefined)
      const wrapper = mountPage()
      vi.advanceTimersByTime(2_000)

      setQuestions(QUESTIONS)
      await wrapper.vm.$nextTick()
      expect(timerText(wrapper)).toBe('10:00')

      vi.advanceTimersByTime(1_000)
      await wrapper.vm.$nextTick()
      expect(timerText(wrapper)).toBe('09:59')
    })

    it('resumes an attempt with its remaining time', () => {
      attemptSession.value = { ...buildAttemptSession(QUESTIONS), expiresAt: '2026-03-01T10:02:30.000Z' }
      const wrapper = mountPage()

      expect(timerText(wrapper)).toBe('02:30')
      expect(wrapper.find('.attempt-timer').classes()).toContain('attempt-timer--warning')
    })

    it('counts down in mm:ss', async () => {
      const wrapper = mountPage()
      vi.advanceTimersByTime(61_000)
      await wrapper.vm.$nextTick()

      expect(timerText(wrapper)).toBe('08:59')
    })

    it('submits once at 0:00 with null for unanswered questions, then opens the results', async () => {
      const wrapper = mountPage()
      await answerFirstQuestion(wrapper)

      await runOutOfTime(wrapper)

      expect(mockSubmitTest).toHaveBeenCalledOnce()
      expect(mockSubmitTest).toHaveBeenCalledWith({
        id: ATTEMPT_ID,
        data: {
          answers: [
            { questionId: 'q1', selectedOptionIndex: 1 },
            { questionId: 'q2', selectedOptionIndex: null },
          ],
        },
      })
      expect(mockRouterPush).toHaveBeenCalledWith('/quiz/results/attempt-1')
    })

    it('locks the quiz and says the time is up', async () => {
      buildDeferredSubmit()
      const wrapper = mountPage()
      await answerFirstQuestion(wrapper)

      await runOutOfTime(wrapper)

      expect(timerText(wrapper)).toBe('00:00')
      expect(wrapper.find('.attempt-time-up-notice__title').text()).toBe('Час вийшов')
      expect(wrapper.findAll('.quiz-question-card__option').every((option) => option.attributes('disabled') !== undefined)).toBe(true)
      expect(wrapper.find('.quiz-nav__next').attributes('disabled')).toBeDefined()
      expect(wrapper.find('.quiz-track__segment').attributes('disabled')).toBeDefined()

      await wrapper.findAll('.quiz-question-card__option')[3]?.trigger('click')
      expect(mockSaveTestAnswer).toHaveBeenCalledOnce()
    })

    it('does not submit twice when a manual submit is in flight at 0:00', async () => {
      const deferredSubmit = buildDeferredSubmit()
      const wrapper = mountPage()
      await answerBothQuestions(wrapper)
      await wrapper.find('.quiz-nav__submit').trigger('click')

      await runOutOfTime(wrapper)
      deferredSubmit.resolve({ id: ATTEMPT_ID })
      await flushPromises()

      expect(mockSubmitTest).toHaveBeenCalledOnce()
      expect(mockRouterPush).toHaveBeenCalledOnce()
    })

    it('stops after a manual submit', async () => {
      const wrapper = mountPage()
      await answerBothQuestions(wrapper)
      vi.advanceTimersByTime(30_000)
      await wrapper.find('.quiz-nav__submit').trigger('click')
      await flushPromises()

      await runOutOfTime(wrapper)

      expect(timerText(wrapper)).toBe('09:30')
      expect(mockSubmitTest).toHaveBeenCalledOnce()
    })

    it('keeps the answers and offers a retry when the auto-submit fails', async () => {
      mockSubmitTest.mockRejectedValueOnce(new Error('Network error'))
      const wrapper = mountPage()
      await answerFirstQuestion(wrapper)

      await runOutOfTime(wrapper)

      expect(mockRouterPush).not.toHaveBeenCalled()
      expect(wrapper.find('.attempt-time-up-notice__text').text()).toContain('Не вдалося відправити відповіді')
      expect(wrapper.findAll('.quiz-question-card__option')[1]?.classes()).toContain('quiz-question-card__option--selected')

      await wrapper.find('.attempt-time-up-notice__retry').trigger('click')
      await flushPromises()

      expect(mockSubmitTest).toHaveBeenCalledTimes(2)
      expect(mockSubmitTest.mock.calls[1]).toEqual(mockSubmitTest.mock.calls[0])
      expect(mockRouterPush).toHaveBeenCalledWith('/quiz/results/attempt-1')
      expect(timerText(wrapper)).toBe('00:00')
    })

    it('shows a retry and keeps the quiz open when a manual submit fails in time', async () => {
      mockSubmitTest.mockRejectedValueOnce(new Error('Network error'))
      const wrapper = mountPage()
      await answerBothQuestions(wrapper)
      await wrapper.find('.quiz-nav__submit').trigger('click')
      await flushPromises()

      expect(wrapper.find('.quiz-nav__submit-error').text()).toContain('Не вдалося завершити тест')
      expect(wrapper.find('.quiz-question-card__option').attributes('disabled')).toBeUndefined()

      await wrapper.find('.quiz-nav__retry').trigger('click')
      await flushPromises()

      expect(mockSubmitTest).toHaveBeenCalledTimes(2)
      expect(mockRouterPush).toHaveBeenCalledWith('/quiz/results/attempt-1')
    })
  })
})
