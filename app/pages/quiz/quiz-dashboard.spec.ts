import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import type { TestAttemptSummary } from '~/composables/useQuiz'

const testHistory = ref<Array<TestAttemptSummary> | undefined>(undefined)
const isLoading = ref(false)
const isError = ref(false)
const mockSignOut = vi.fn()

vi.mock('~/composables/useQuiz', () => ({
  useTestHistory: () => ({ data: testHistory, isLoading, isError }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('useAuth', () => ({
  signOut: mockSignOut,
  data: ref({ user: { email: 'student@example.com' } }),
}))

import QuizDashboardPage from './index.vue'

const ATTEMPTS: Array<TestAttemptSummary> = [
  { id: 'attempt-high', score: 17, totalQuestions: 20, percentage: 85, completedAt: '2026-01-15T10:30:00.000Z' },
  { id: 'attempt-mid', score: 12, totalQuestions: 20, percentage: 60, completedAt: '2026-01-14T10:30:00.000Z' },
  { id: 'attempt-low', score: 5, totalQuestions: 20, percentage: 25, completedAt: '2026-01-13T10:30:00.000Z' },
]

const mountPage = () =>
  mount(QuizDashboardPage, {
    global: {
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        AppHeader: { template: '<header><slot name="left" /><slot name="right" /></header>' },
      },
    },
  })

describe('QuizDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    testHistory.value = undefined
    isLoading.value = false
    isError.value = false
    mockSignOut.mockResolvedValue(undefined)
  })

  it('renders the signed-in user email', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__email').text()).toBe('student@example.com')
  })

  it('links the start button to /quiz/take', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__btn-primary').attributes('href')).toBe('/quiz/take')
  })

  it('calls signOut with /login callback when sign-out is clicked', async () => {
    const wrapper = mountPage()
    await wrapper.find('.dashboard__signout').trigger('click')
    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' })
  })

  it('renders three skeletons while loading', () => {
    isLoading.value = true
    const wrapper = mountPage()
    expect(wrapper.findAll('.dashboard__skeleton')).toHaveLength(3)
    expect(wrapper.find('.dashboard__list').exists()).toBe(false)
  })

  it('renders an error message when the request fails', () => {
    isError.value = true
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__error').text()).toContain('Не вдалося завантажити історію')
  })

  it('renders the empty state when history is empty', () => {
    testHistory.value = []
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__empty-title').text()).toBe('Ще немає тестів')
  })

  it('renders the empty state when history is undefined', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__empty').exists()).toBe(true)
  })

  it('renders one link per attempt pointing to its results page', () => {
    testHistory.value = ATTEMPTS
    const wrapper = mountPage()
    const attemptLinks = wrapper.findAll('.dashboard__attempt')
    expect(attemptLinks).toHaveLength(3)
    expect(attemptLinks.map((attemptLink) => attemptLink.attributes('href'))).toEqual([
      '/quiz/results/attempt-high',
      '/quiz/results/attempt-mid',
      '/quiz/results/attempt-low',
    ])
  })

  it('renders the score and percentage of an attempt', () => {
    testHistory.value = ATTEMPTS
    const wrapper = mountPage()
    const firstAttempt = wrapper.find('.dashboard__attempt')
    expect(firstAttempt.find('.dashboard__attempt-score').text()).toBe('17 / 20 правильно')
    expect(firstAttempt.find('.dashboard__badge').text()).toBe('85%')
  })

  it('renders a formatted completion date', () => {
    testHistory.value = ATTEMPTS
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__attempt-date').text()).toContain('2026')
  })

  it.each([
    ['attempt-high', 'score--high'],
    ['attempt-mid', 'score--mid'],
    ['attempt-low', 'score--low'],
  ])('applies the right score class to %s', (attemptId: string, expectedClass: string) => {
    testHistory.value = ATTEMPTS
    const wrapper = mountPage()
    const attemptLink = wrapper.find(`[href="/quiz/results/${attemptId}"]`)
    expect(attemptLink.find('.dashboard__badge').classes()).toContain(expectedClass)
  })
})
