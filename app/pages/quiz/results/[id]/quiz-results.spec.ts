import { mount } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import { ref } from 'vue'
import QuizResultsPage from './index.vue'

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: 'attempt-123' } }),
}))

vi.mock('@tanstack/vue-query', () => ({
  useQuery: () => ({
    data: ref({
      percentage: 85,
      score: 17,
      totalQuestions: 20,
      completedAt: '2026-01-15T10:30:00.000Z',
      answers: [
        {
          questionText: 'Коли Україна проголосила незалежність?',
          isCorrect: true,
          correctOptionIndex: 1,
          selectedOptionIndex: 1,
          options: [
            { text: '1989' },
            { text: '1991' },
            { text: '1993' },
            { text: '1995' },
          ],
        },
      ],
    }),
    isLoading: ref(false),
    isError: ref(false),
  }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('$fetch', vi.fn())

const mountPage = () =>
  mount(QuizResultsPage, {
    global: {
      stubs: {
        NuxtLink: { template: '<a><slot /></a>' },
        AppHeader: { template: '<header><slot name="left" /><slot name="right" /></header>' },
      },
    },
  })

describe('QuizResultsPage', () => {
  it('displays the score percentage', () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('85%')
  })

  it('displays correct answers count', () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('17 із 20 правильно')
  })

  it('applies high score color class for scores ≥ 80%', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.results__score--high').exists()).toBe(true)
  })

  it('renders answer review section', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.results__review').exists()).toBe(true)
  })

  it('marks correct answer with --correct modifier', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.results__answer--correct').exists()).toBe(true)
  })

  it('renders question text in review', () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('Коли Україна проголосила незалежність?')
  })
})
