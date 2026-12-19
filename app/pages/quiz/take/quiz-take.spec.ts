import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import QuizTakePage from './index.vue'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('~/composables/useQuiz', () => ({
  useQuizQuestions: () => ({
    data: ref([
      {
        id: 'q1',
        text: 'Коли Україна проголосила незалежність?',
        difficulty: 'easy',
        category: 'НМТ 2026 Варіант 1',
        options: [
          { text: '1989', isCorrect: false },
          { text: '1991', isCorrect: true },
          { text: '1993', isCorrect: false },
          { text: '1995', isCorrect: false },
        ],
      },
      {
        id: 'q2',
        text: 'Яка столиця України?',
        difficulty: 'easy',
        category: 'НМТ 2026 Варіант 1',
        options: [
          { text: 'Львів', isCorrect: false },
          { text: 'Харків', isCorrect: false },
          { text: 'Київ', isCorrect: true },
          { text: 'Одеса', isCorrect: false },
        ],
      },
    ]),
    isLoading: ref(false),
    isError: ref(false),
  }),
  useSubmitTest: () => ({
    mutateAsync: vi.fn().mockResolvedValue({ id: 'attempt-1' }),
    isPending: ref(false),
  }),
}))

vi.stubGlobal('definePageMeta', vi.fn())

const mountPage = () =>
  mount(QuizTakePage, {
    global: {
      stubs: {
        NuxtLink: { template: '<a><slot /></a>' },
        AppHeader: { template: '<header><slot name="left" /><slot name="right" /></header>' },
      },
    },
  })

describe('QuizTakePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the first question', () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('Коли Україна проголосила незалежність?')
  })

  it('renders four answer options', () => {
    const wrapper = mountPage()
    expect(wrapper.findAll('.quiz__option')).toHaveLength(4)
  })

  it('renders progress track segments for each question', () => {
    const wrapper = mountPage()
    expect(wrapper.findAll('.quiz__track-segment')).toHaveLength(2)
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

    const nextButton = wrapper.find('.quiz__btn-primary')
    expect(nextButton.attributes('disabled')).toBeUndefined()
  })

  it('advances to the next question on next click', async () => {
    const wrapper = mountPage()
    await wrapper.find('.quiz__option').trigger('click')
    await wrapper.find('.quiz__btn-primary').trigger('click')

    expect(wrapper.text()).toContain('Яка столиця України?')
  })
})
