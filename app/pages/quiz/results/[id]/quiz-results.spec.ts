import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import type { TestAttemptDetail } from '~/api/generated/model'
import QuizResultsPage from './index.vue'

const attemptDetail = ref<TestAttemptDetail | undefined>(undefined)
const isLoading = ref(false)
const isError = ref(false)
const mockUseTestAttemptDetail = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: 'attempt-123' } }),
}))

vi.mock('~/composables/useQuiz', () => ({
  useTestAttemptDetail: (attemptId: string) => {
    mockUseTestAttemptDetail(attemptId)
    return { data: attemptDetail, isLoading, isError }
  },
}))

vi.stubGlobal('definePageMeta', vi.fn())

const buildAttemptDetail = (overrides: Partial<TestAttemptDetail> = {}): TestAttemptDetail => ({
  id: 'attempt-123',
  percentage: 85,
  score: 17,
  totalQuestions: 20,
  finishReason: 'submitted',
  completedAt: '2026-01-15T10:30:00.000Z',
  answers: [
    {
      questionText: 'Коли Україна проголосила незалежність?',
      isCorrect: true,
      correctOptionIndex: 1,
      selectedOptionIndex: 1,
      options: [{ text: '1989' }, { text: '1991' }, { text: '1993' }, { text: '1995' }],
    },
    {
      questionText: 'Яка столиця України?',
      isCorrect: false,
      correctOptionIndex: 2,
      selectedOptionIndex: 0,
      options: [{ text: 'Львів' }, { text: 'Харків' }, { text: 'Київ' }, { text: 'Одеса' }],
    },
  ],
  ...overrides,
})

const mountPage = () =>
  mount(QuizResultsPage, {
    global: {
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        AppHeader: { template: '<header><slot name="left" /><slot name="right" /></header>' },
      },
    },
  })

describe('QuizResultsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    attemptDetail.value = buildAttemptDetail()
    isLoading.value = false
    isError.value = false
  })

  it('queries the attempt by route id', () => {
    mountPage()
    expect(mockUseTestAttemptDetail).toHaveBeenCalledWith('attempt-123')
  })

  it('renders skeletons while loading', () => {
    isLoading.value = true
    const wrapper = mountPage()
    expect(wrapper.findAll('.results__skeleton--answer')).toHaveLength(5)
    expect(wrapper.find('.results__summary').exists()).toBe(false)
  })

  it('renders an error message when the request fails', () => {
    isError.value = true
    const wrapper = mountPage()
    expect(wrapper.find('.results__error').text()).toContain('Не вдалося завантажити результати')
  })

  it('renders nothing in main when there is no data', () => {
    attemptDetail.value = undefined
    const wrapper = mountPage()
    expect(wrapper.find('.results__summary').exists()).toBe(false)
    expect(wrapper.find('.results__error').exists()).toBe(false)
  })

  it('displays the score percentage', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.results__score').text()).toBe('85%')
  })

  it('displays correct answers count', () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('17 із 20 правильно')
  })

  it('displays a formatted completion date', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.results__summary-date').text()).toContain('2026')
  })

  it.each([
    [85, 'results__score--high'],
    [80, 'results__score--high'],
    [60, 'results__score--mid'],
    [50, 'results__score--mid'],
    [25, 'results__score--low'],
  ])('applies the right score class for %i%%', (percentage: number, expectedClass: string) => {
    attemptDetail.value = buildAttemptDetail({ percentage })
    const wrapper = mountPage()
    expect(wrapper.find('.results__score').classes()).toContain(expectedClass)
  })

  it('renders retry and back links', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.results__btn-primary').attributes('href')).toBe('/quiz/take')
    expect(wrapper.find('.results__btn-secondary').attributes('href')).toBe('/quiz')
  })

  it('renders one review block per answer with numbered questions', () => {
    const wrapper = mountPage()
    const questionTexts = wrapper.findAll('.results__answer-question').map((question) => question.text())
    expect(questionTexts).toEqual(['1. Коли Україна проголосила незалежність?', '2. Яка столиця України?'])
  })

  it('marks correct and wrong answers with modifiers', () => {
    const wrapper = mountPage()
    const [correctAnswer, wrongAnswer] = wrapper.findAll('.results__answer')
    expect(correctAnswer?.classes()).toContain('results__answer--correct')
    expect(correctAnswer?.find('.results__answer-icon').text()).toBe('✓')
    expect(wrongAnswer?.classes()).toContain('results__answer--wrong')
    expect(wrongAnswer?.find('.results__answer-icon').text()).toBe('✗')
  })

  it('highlights the correct option and the wrongly selected option', () => {
    const wrapper = mountPage()
    const wrongAnswerOptions = wrapper.findAll('.results__answer')[1]?.findAll('.results__option') ?? []
    expect(wrongAnswerOptions[0]?.classes()).toContain('results__option--wrong')
    expect(wrongAnswerOptions[0]?.find('.results__option-strikethrough').exists()).toBe(true)
    expect(wrongAnswerOptions[2]?.classes()).toContain('results__option--correct')
    expect(wrongAnswerOptions[2]?.find('.results__option-tag').text()).toBe('правильно')
    expect(wrongAnswerOptions[1]?.classes()).toContain('results__option--neutral')
  })

  it('renders Ukrainian option letters', () => {
    const wrapper = mountPage()
    const optionLetters = wrapper.find('.results__answer').findAll('.results__option-letter').map((letter) => letter.text())
    expect(optionLetters).toEqual(['А', 'Б', 'В', 'Г'])
  })

  it('does not show the timeout note for a submitted attempt', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.results__timeout-note').exists()).toBe(false)
    expect(wrapper.find('.results__no-answer').exists()).toBe(false)
  })

  it('explains that only saved answers counted when time ran out', () => {
    attemptDetail.value = buildAttemptDetail({ finishReason: 'timeout' })
    const wrapper = mountPage()
    expect(wrapper.find('.results__timeout-note').text()).toContain('Час вийшов')
  })

  it('marks an unanswered question and highlights only its correct option', () => {
    const [answeredQuestion, unansweredQuestion] = buildAttemptDetail().answers
    if (!answeredQuestion || !unansweredQuestion) throw new Error('Fixture needs two answers')
    attemptDetail.value = buildAttemptDetail({
      finishReason: 'timeout',
      answers: [answeredQuestion, { ...unansweredQuestion, selectedOptionIndex: null }],
    })
    const wrapper = mountPage()
    const unansweredBlock = wrapper.findAll('.results__answer')[1]

    expect(unansweredBlock?.find('.results__no-answer').text()).toBe('Без відповіді')
    expect(unansweredBlock?.findAll('.results__option--wrong')).toHaveLength(0)
    expect(unansweredBlock?.findAll('.results__option--correct')).toHaveLength(1)
  })
})
