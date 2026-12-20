import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import type { QuestionResponse } from '~/api/generated/model'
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

const questions = ref<Array<QuestionResponse> | undefined>(undefined)
const isLoading = ref(false)
const isError = ref(false)
const isSubmitting = ref(false)
const mockSubmitTest = vi.fn()
const mockRouterPush = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockRouterPush }),
}))

vi.mock('~/composables/useQuiz', () => ({
  useQuizQuestions: () => ({ data: questions, isLoading, isError }),
  useSubmitTest: () => ({ mutateAsync: mockSubmitTest, isPending: isSubmitting }),
}))

vi.stubGlobal('definePageMeta', vi.fn())

const mountPage = () =>
  mount(QuizTakePage, {
    global: {
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        AppHeader: { template: '<header><slot name="left" /><slot name="right" /></header>' },
      },
    },
  })

const selectOptionAndAdvance = async (wrapper: ReturnType<typeof mountPage>, optionIndex: number): Promise<void> => {
  await wrapper.findAll('.quiz__option')[optionIndex]?.trigger('click')
  await wrapper.find('.quiz__btn-primary').trigger('click')
}

describe('QuizTakePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    questions.value = QUESTIONS
    isLoading.value = false
    isError.value = false
    isSubmitting.value = false
    mockSubmitTest.mockResolvedValue({ id: 'attempt-1' })
  })

  it('renders skeletons while loading', () => {
    isLoading.value = true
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
    questions.value = undefined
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
    const trackSegments = wrapper.findAll('.quiz__track-segment')
    expect(trackSegments).toHaveLength(2)
    expect(trackSegments[0]?.classes()).toContain('quiz__track-segment--active')
    expect(trackSegments[1]?.classes()).toContain('quiz__track-segment--pending')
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
    expect(wrapper.findAll('.quiz__track-segment')[0]?.classes()).toContain('quiz__track-segment--done')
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
