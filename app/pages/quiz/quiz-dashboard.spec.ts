import { flushPromises, mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import AttemptFinishInfo from '~/components/AttemptFinishInfo/AttemptFinishInfo.vue'
import ConfirmDialog from '~/components/ConfirmDialog/ConfirmDialog.vue'
import AttemptModeBadge from '~/components/AttemptModeBadge/AttemptModeBadge.vue'
import HistoryLoadMore from '~/components/HistoryLoadMore/HistoryLoadMore.vue'
import MistakesPracticeButton from '~/components/MistakesPracticeButton/MistakesPracticeButton.vue'
import type { MistakesSummary, TestAttemptSummary } from '~/api/generated/model'

import QuizDashboardPage from './index.vue'

const testHistory = ref<Array<TestAttemptSummary> | undefined>(undefined)
const isLoading = ref(false)
const isError = ref(false)
const isDeleting = ref(false)
const hasNextPage = ref(false)
const isFetchingNextPage = ref(false)
const isFetchNextPageError = ref(false)
const mistakesSummary = ref<MistakesSummary | undefined>(undefined)
const hasMistakesSummaryFailed = ref(false)
const mockSignOut = vi.fn()
const mockDeleteAttempt = vi.fn()
const mockFetchNextPage = vi.fn()

vi.mock('~/composables/useQuiz', () => ({
  useTestHistory: () => ({
    data: testHistory,
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage: mockFetchNextPage,
  }),
  useDeleteTestAttempt: () => ({ mutateAsync: mockDeleteAttempt, isPending: isDeleting }),
  useMistakesSummary: () => ({ data: mistakesSummary, isError: hasMistakesSummaryFailed }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('useAuth', () => ({
  signOut: mockSignOut,
  data: ref({ user: { email: 'student@example.com' } }),
}))

const ATTEMPTS: Array<TestAttemptSummary> = [
  { id: 'attempt-high', score: 17, totalQuestions: 20, percentage: 85, finishReason: 'submitted', mode: 'random', completedAt: '2026-01-15T10:30:00.000Z' },
  { id: 'attempt-mid', score: 12, totalQuestions: 20, percentage: 60, finishReason: 'submitted', mode: 'random', completedAt: '2026-01-14T10:30:00.000Z' },
  { id: 'attempt-low', score: 5, totalQuestions: 20, percentage: 25, finishReason: 'submitted', mode: 'random', completedAt: '2026-01-13T10:30:00.000Z' },
]

const mountPage = () =>
  mount(QuizDashboardPage, {
    global: {
      components: { AttemptFinishInfo, AttemptModeBadge, ConfirmDialog, HistoryLoadMore, MistakesPracticeButton },
      stubs: {
        Teleport: true,
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        AppLogo: true,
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
    isDeleting.value = false
    hasNextPage.value = false
    isFetchingNextPage.value = false
    isFetchNextPageError.value = false
    mistakesSummary.value = undefined
    hasMistakesSummaryFailed.value = false
    mockFetchNextPage.mockResolvedValue(undefined)
    mockSignOut.mockResolvedValue(undefined)
    mockDeleteAttempt.mockResolvedValue(undefined)
  })

  it('renders the signed-in user email', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__email').text()).toBe('student@example.com')
  })

  it('links the quick quiz to /quiz/take and the full exam to /exam', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__btn-primary').attributes('href')).toBe('/quiz/take')
    expect(wrapper.find('.dashboard__btn-primary').text()).toBe('Швидкий квіз')
    expect(wrapper.find('.dashboard__btn-secondary').attributes('href')).toBe('/exam')
    expect(wrapper.find('.dashboard__btn-secondary').text()).toBe('Повний тест НМТ')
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

  it('keeps the loaded attempts on screen when a later page fails', () => {
    testHistory.value = ATTEMPTS
    isError.value = true
    isFetchNextPageError.value = true
    const wrapper = mountPage()
    expect(wrapper.find('.dashboard__error').exists()).toBe(false)
    expect(wrapper.findAll('.dashboard__attempt')).toHaveLength(3)
    expect(wrapper.find('.history-load-more__retry').exists()).toBe(true)
  })

  it('fetches the next page when the load-more block asks for it', async () => {
    testHistory.value = ATTEMPTS
    isFetchNextPageError.value = true
    const wrapper = mountPage()
    await wrapper.find('.history-load-more__retry').trigger('click')
    expect(mockFetchNextPage).toHaveBeenCalledOnce()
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

  describe('mistakes mode', () => {
    it('links to a mistakes attempt with the current count', () => {
      mistakesSummary.value = { count: 4 }
      const mistakesLink = mountPage().find('[href="/quiz/take?mode=mistakes"]')
      expect(mistakesLink.text()).toBe('Робота над помилками (4)')
    })

    it('disables the mistakes button with a hint when there are none', () => {
      mistakesSummary.value = { count: 0 }
      const wrapper = mountPage()
      expect(wrapper.find('[href="/quiz/take?mode=mistakes"]').exists()).toBe(false)
      expect(wrapper.find('.mistakes-practice__button').attributes('disabled')).toBeDefined()
      expect(wrapper.find('.mistakes-practice__hint').exists()).toBe(true)
    })

    it('marks mistakes-mode attempts in the history', () => {
      testHistory.value = [
        { ...ATTEMPTS[0]!, id: 'attempt-mistakes', mode: 'mistakes' },
        { ...ATTEMPTS[1]!, id: 'attempt-random' },
      ]
      const wrapper = mountPage()
      expect(wrapper.find('[href="/quiz/results/attempt-mistakes"] .attempt-mode-badge').text()).toBe('Помилки')
      expect(wrapper.find('[href="/quiz/results/attempt-random"] .attempt-mode-badge').exists()).toBe(false)
    })
  })

  describe('how an attempt ended', () => {
    const FINISHED_ATTEMPTS: Array<TestAttemptSummary> = [
      { id: 'attempt-submitted', score: 8, totalQuestions: 10, percentage: 80, finishReason: 'submitted', mode: 'random', startedAt: '2026-01-15T10:00:00.000Z', completedAt: '2026-01-15T10:04:12.000Z' },
      { id: 'attempt-timeout', score: 3, totalQuestions: 10, percentage: 30, finishReason: 'timeout', mode: 'mistakes', startedAt: '2026-01-14T10:00:00.000Z', completedAt: '2026-01-14T10:10:00.000Z' },
      { id: 'attempt-legacy', score: 5, totalQuestions: 10, percentage: 50, finishReason: 'submitted', mode: 'random', completedAt: '2026-01-13T10:30:00.000Z' },
    ]

    const attemptMeta = (wrapper: ReturnType<typeof mountPage>, attemptId: string) =>
      wrapper.find(`[href="/quiz/results/${attemptId}"] .dashboard__attempt-meta`)

    beforeEach(() => {
      testHistory.value = FINISHED_ATTEMPTS
    })

    it('shows the time spent next to the date of a submitted attempt', () => {
      const meta = attemptMeta(mountPage(), 'attempt-submitted')
      expect(meta.find('[aria-hidden="true"]').text()).toBe('за 4:12')
      expect(meta.text()).not.toContain('Час вийшов')
    })

    it('shows "Час вийшов" and no duration for a timed-out attempt', () => {
      const meta = attemptMeta(mountPage(), 'attempt-timeout')
      expect(meta.text()).toContain('Час вийшов')
      expect(meta.find('time').exists()).toBe(false)
    })

    it('shows neither for a legacy attempt without a start date', () => {
      const meta = attemptMeta(mountPage(), 'attempt-legacy')
      expect(meta.find('.attempt-finish-info').exists()).toBe(false)
      expect(meta.text()).toBe(meta.find('.dashboard__attempt-date').text())
    })
  })

  describe('deleting an attempt', () => {
    const openDialogForFirstAttempt = async () => {
      testHistory.value = ATTEMPTS
      const wrapper = mountPage()
      await wrapper.find('.dashboard__delete').trigger('click')
      return wrapper
    }

    it('renders a delete button per attempt, outside the results link', () => {
      testHistory.value = ATTEMPTS
      const wrapper = mountPage()
      expect(wrapper.findAll('.dashboard__delete')).toHaveLength(3)
      expect(wrapper.find('.dashboard__attempt .dashboard__delete').exists()).toBe(false)
    })

    it('does not show the confirmation dialog initially', () => {
      testHistory.value = ATTEMPTS
      const wrapper = mountPage()
      expect(wrapper.find('[role="alertdialog"]').exists()).toBe(false)
    })

    it('opens a dialog warning that the attempt is deleted permanently', async () => {
      const wrapper = await openDialogForFirstAttempt()
      const dialogMessage = wrapper.find('.confirm-dialog__message').text()
      expect(wrapper.find('[role="alertdialog"]').exists()).toBe(true)
      expect(dialogMessage).toContain('17 / 20')
      expect(dialogMessage).toContain('назавжди')
      expect(mockDeleteAttempt).not.toHaveBeenCalled()
    })

    it('closes the dialog without deleting on cancel', async () => {
      const wrapper = await openDialogForFirstAttempt()
      await wrapper.find('.confirm-dialog__btn--cancel').trigger('click')
      expect(wrapper.find('[role="alertdialog"]').exists()).toBe(false)
      expect(mockDeleteAttempt).not.toHaveBeenCalled()
    })

    it('deletes the selected attempt and closes the dialog on confirm', async () => {
      const wrapper = await openDialogForFirstAttempt()
      await wrapper.find('.confirm-dialog__btn--danger').trigger('click')
      await flushPromises()
      expect(mockDeleteAttempt).toHaveBeenCalledWith({ id: 'attempt-high' })
      expect(wrapper.find('[role="alertdialog"]').exists()).toBe(false)
    })

    it('keeps the dialog open with an error when the delete fails', async () => {
      mockDeleteAttempt.mockRejectedValue(new Error('Network error'))
      const wrapper = await openDialogForFirstAttempt()
      await wrapper.find('.confirm-dialog__btn--danger').trigger('click')
      await flushPromises()
      expect(wrapper.find('[role="alertdialog"]').exists()).toBe(true)
      expect(wrapper.find('.confirm-dialog__error').text()).toContain('Не вдалося видалити')
    })
  })
})
