import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import type { QuestionResponse, SavedAnswer, TestAttemptSession } from '~/api/generated/model'
import QuizTrack from '~/components/QuizTrack/QuizTrack.vue'
import QuizTakePage from './index.vue'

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

const buildAttemptSession = (
  questions: Array<QuestionResponse>,
  savedAnswers: Array<SavedAnswer> = [],
): TestAttemptSession => ({
  id: ATTEMPT_ID,
  questions,
  savedAnswers,
  startedAt: '2026-03-01T10:00:00.000Z',
  expiresAt: '2026-03-01T10:10:00.000Z',
  serverNow: '2026-03-01T10:00:00.000Z',
})

const attemptSession = ref<TestAttemptSession | undefined>(undefined)
const isError = ref(false)
const isSubmitting = ref(false)
const mockStartTestAttempt = vi.fn()
const mockSaveTestAnswer = vi.fn()
const mockSubmitTest = vi.fn()

const setQuestions = (questions: Array<QuestionResponse> | undefined): void => {
  attemptSession.value = questions ? buildAttemptSession(questions) : undefined
}
const mockRouterPush = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockRouterPush }),
}))

vi.mock('~/composables/useQuiz', () => ({
  useStartTestAttempt: () => ({ mutate: mockStartTestAttempt, data: attemptSession, isError }),
  useSaveTestAnswer: () => ({ mutate: mockSaveTestAnswer }),
  useSubmitTest: () => ({ mutateAsync: mockSubmitTest, isPending: isSubmitting }),
}))

vi.stubGlobal('definePageMeta', vi.fn())

const mountPage = () =>
  mount(QuizTakePage, {
    global: {
      components: { QuizTrack },
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        AppHeader: { template: '<header><slot name="left" /><slot name="right" /></header>' },
      },
    },
  })

const clickTrackSegment = async (wrapper: ReturnType<typeof mountPage>, questionIndex: number): Promise<void> => {
  await wrapper.findAll('.quiz-track__segment')[questionIndex]?.trigger('click')
}

const selectOptionAndAdvance = async (wrapper: ReturnType<typeof mountPage>, optionIndex: number): Promise<void> => {
  await wrapper.findAll('.quiz__option')[optionIndex]?.trigger('click')
  await wrapper.find('.quiz__btn-primary').trigger('click')
}

describe('QuizTakePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setQuestions(QUESTIONS)
    isError.value = false
    isSubmitting.value = false
    mockSubmitTest.mockResolvedValue({ id: 'attempt-1' })
  })

  it('starts or resumes the attempt on mount', () => {
    mountPage()
    expect(mockStartTestAttempt).toHaveBeenCalledOnce()
  })

  it('restores the saved answers of a resumed attempt', () => {
    attemptSession.value = buildAttemptSession(QUESTIONS, [
      { questionId: 'q1', selectedOptionIndex: 2 },
      { questionId: 'q2', selectedOptionIndex: null },
    ])
    const wrapper = mountPage()

    expect(wrapper.findAll('.quiz__option')[2]?.classes()).toContain('quiz__option--selected')
    const trackSegments = wrapper.findAll('.quiz-track__segment')
    expect(trackSegments[0]?.classes()).toContain('quiz-track__segment--answered')
    expect(trackSegments[1]?.classes()).toContain('quiz-track__segment--unanswered')
  })

  it('saves each selection to the attempt', async () => {
    const wrapper = mountPage()
    await wrapper.findAll('.quiz__option')[1]?.trigger('click')
    await wrapper.findAll('.quiz__option')[3]?.trigger('click')

    expect(mockSaveTestAnswer.mock.calls).toEqual([
      [{ id: ATTEMPT_ID, data: { questionId: 'q1', selectedOptionIndex: 1 } }],
      [{ id: ATTEMPT_ID, data: { questionId: 'q1', selectedOptionIndex: 3 } }],
    ])
  })

  it('renders skeletons while loading', () => {
    setQuestions(undefined)
    const wrapper = mountPage()
    expect(wrapper.findAll('.quiz__skeleton--option')).toHaveLength(4)
    expect(wrapper.find('.quiz__card').exists()).toBe(false)
  })

  it('renders an error block when questions fail to load', () => {
    isError.value = true
    const wrapper = mountPage()
    expect(wrapper.find('.quiz__error').exists()).toBe(true)
  })

  it('shows a placeholder total in the header while questions are unknown', () => {
    setQuestions(undefined)
    const wrapper = mountPage()
    expect(wrapper.find('.quiz__progress-label').text()).toBe('Питання 1 із …')
  })

  it('renders the progress label', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.quiz__progress-label').text()).toBe('Питання 1 із 2')
  })

  it('renders the first question with its meta', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.quiz__question').text()).toBe('Коли Україна проголосила незалежність?')
    expect(wrapper.find('.quiz__category').text()).toBe('НМТ 2026 Варіант 1')
    expect(wrapper.find('.quiz__difficulty').classes()).toContain('quiz__difficulty--easy')
  })

  it('renders four answer options with Ukrainian letters', () => {
    const wrapper = mountPage()
    const optionLetters = wrapper.findAll('.quiz__option-letter').map((letter) => letter.text())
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
    await wrapper.find('.quiz__option').trigger('click')

    expect(wrapper.findAll('.quiz-track__segment')[0]?.classes()).toContain('quiz-track__segment--answered')
  })

  it('opens the clicked question, even an unanswered one ahead', async () => {
    const wrapper = mountPage()
    await clickTrackSegment(wrapper, 1)

    expect(wrapper.find('.quiz__question').text()).toBe('Яка столиця України?')
    expect(wrapper.find('.quiz__progress-label').text()).toBe('Питання 2 із 2')
    expect(wrapper.findAll('.quiz-track__segment')[1]?.classes()).toContain('quiz-track__segment--active')
  })

  it('shows the current selection of a question opened from the track', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 3)
    await clickTrackSegment(wrapper, 0)

    expect(wrapper.find('.quiz__question').text()).toBe('Коли Україна проголосила незалежність?')
    expect(wrapper.findAll('.quiz__option')[3]?.classes()).toContain('quiz__option--selected')
  })

  it('keeps submit disabled on the last question while an earlier one is unanswered', async () => {
    setQuestions(THREE_QUESTIONS)
    const wrapper = mountPage()
    await clickTrackSegment(wrapper, 2)
    await wrapper.findAll('.quiz__option')[0]?.trigger('click')

    expect(wrapper.find('.quiz__btn-submit').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.quiz__unanswered-hint').text()).toBe('Без відповіді: 2')
  })

  it('jumps to the first unanswered question from the hint', async () => {
    setQuestions(THREE_QUESTIONS)
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 0)
    await clickTrackSegment(wrapper, 2)
    await wrapper.find('.quiz__unanswered-hint').trigger('click')

    expect(wrapper.find('.quiz__question').text()).toBe('Яка столиця України?')
  })

  it('hides the hint and enables submit once every question is answered', async () => {
    const wrapper = mountPage()
    await clickTrackSegment(wrapper, 1)
    await wrapper.findAll('.quiz__option')[2]?.trigger('click')
    expect(wrapper.find('.quiz__btn-submit').attributes('disabled')).toBeDefined()

    await clickTrackSegment(wrapper, 0)
    await wrapper.findAll('.quiz__option')[1]?.trigger('click')
    await clickTrackSegment(wrapper, 1)

    expect(wrapper.find('.quiz__unanswered-hint').exists()).toBe(false)
    expect(wrapper.find('.quiz__btn-submit').attributes('disabled')).toBeUndefined()
  })

  it('never submits while a question is unanswered', async () => {
    const wrapper = mountPage()
    await clickTrackSegment(wrapper, 1)
    await wrapper.findAll('.quiz__option')[2]?.trigger('click')
    await wrapper.find('.quiz__btn-submit').trigger('click')
    await flushPromises()

    expect(mockSubmitTest).not.toHaveBeenCalled()
  })

  it('submits the changed selection after revisiting a question via the track', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 0)
    await wrapper.findAll('.quiz__option')[2]?.trigger('click')
    await clickTrackSegment(wrapper, 0)
    await wrapper.findAll('.quiz__option')[3]?.trigger('click')
    await clickTrackSegment(wrapper, 1)
    await wrapper.find('.quiz__btn-submit').trigger('click')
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
    expect(wrapper.find('.quiz__btn-secondary').exists()).toBe(false)
  })

  it('disables next button until an answer is selected', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.quiz__btn-primary').attributes('disabled')).toBeDefined()
  })

  it('marks selected option with --selected modifier', async () => {
    const wrapper = mountPage()
    const firstOption = wrapper.find('.quiz__option')
    await firstOption.trigger('click')

    expect(firstOption.classes()).toContain('quiz__option--selected')
  })

  it('enables next button after selecting an answer', async () => {
    const wrapper = mountPage()
    await wrapper.find('.quiz__option').trigger('click')

    expect(wrapper.find('.quiz__btn-primary').attributes('disabled')).toBeUndefined()
  })

  it('advances to the next question and updates progress', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)

    expect(wrapper.find('.quiz__question').text()).toBe('Яка столиця України?')
    expect(wrapper.find('.quiz__progress-label').text()).toBe('Питання 2 із 2')
    expect(wrapper.findAll('.quiz-track__segment')[0]?.classes()).toContain('quiz-track__segment--answered')
  })

  it('shows the submit button on the last question', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)

    expect(wrapper.find('.quiz__btn-primary').exists()).toBe(false)
    expect(wrapper.find('.quiz__btn-submit').text()).toBe('Завершити тест')
    expect(wrapper.find('.quiz__btn-submit').attributes('disabled')).toBeDefined()
  })

  it('goes back to the previous question and keeps its answer selected', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)
    await wrapper.find('.quiz__btn-secondary').trigger('click')

    expect(wrapper.find('.quiz__question').text()).toBe('Коли Україна проголосила незалежність?')
    expect(wrapper.findAll('.quiz__option')[1]?.classes()).toContain('quiz__option--selected')
  })

  it('submits all answers and navigates to the results page', async () => {
    const wrapper = mountPage()
    await selectOptionAndAdvance(wrapper, 1)
    await wrapper.findAll('.quiz__option')[2]?.trigger('click')
    await wrapper.find('.quiz__btn-submit').trigger('click')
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
    await wrapper.findAll('.quiz__option')[2]?.trigger('click')
    isSubmitting.value = true
    await wrapper.vm.$nextTick()

    const submitButton = wrapper.find('.quiz__btn-submit')
    expect(submitButton.text()).toBe('Відправляємо…')
    expect(submitButton.attributes('disabled')).toBeDefined()
  })
})
