import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import type { MistakesSummary, TestAttemptDetail } from '~/api/generated/model'
import AppHeader from '~/components/AppHeader/AppHeader.vue'
import AttemptModeBadge from '~/components/AttemptModeBadge/AttemptModeBadge.vue'
import AttemptAnswerReview from '~/components/AttemptAnswerReview/AttemptAnswerReview.vue'
import AttemptResultSummary from '~/components/AttemptResultSummary/AttemptResultSummary.vue'
import GuestRegisterPrompt from '~/components/GuestRegisterPrompt/GuestRegisterPrompt.vue'
import ShareResult from '~/components/ShareResult/ShareResult.vue'
import QuizResultsPage from './index.vue'
import { buildApiError } from '~~/tests/unit/api-error'

const attemptDetail = ref<TestAttemptDetail | undefined>(undefined)
const isLoading = ref(false)
const isError = ref(false)
const requestError = ref<unknown>(null)
const authStatus = ref<'authenticated' | 'unauthenticated'>('authenticated')
const mockUseTestAttemptDetail = vi.fn()
const mistakesSummary = ref<MistakesSummary | undefined>(undefined)
const mockUseMistakesSummary = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: 'attempt-123' } }),
}))

vi.mock('~/composables/useQuiz', () => ({
  useTestAttemptDetail: (attemptId: string) => {
    mockUseTestAttemptDetail(attemptId)
    return { data: attemptDetail, isLoading, isError, error: requestError }
  },
  useMistakesSummary: (isEnabled: () => boolean) => {
    mockUseMistakesSummary(isEnabled())
    return { data: mistakesSummary }
  },
}))

vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('useAuth', () => ({ status: authStatus }))

const buildAttemptDetail = (overrides: Partial<TestAttemptDetail> = {}): TestAttemptDetail => ({
  id: 'attempt-123',
  percentage: 85,
  score: 17,
  totalQuestions: 20,
  finishReason: 'submitted',
  mode: 'random',
  completedAt: '2026-01-15T10:30:00.000Z',
  shareToken: null,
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
      components: { AppHeader, AttemptAnswerReview, AttemptModeBadge, AttemptResultSummary, GuestRegisterPrompt, ShareResult },
      stubs: { ShareResult: true },
    },
  })

describe('QuizResultsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    attemptDetail.value = buildAttemptDetail()
    isLoading.value = false
    isError.value = false
    requestError.value = null
    authStatus.value = 'authenticated'
    mistakesSummary.value = undefined
  })

  describe('mistakes mode', () => {
    it('shows how many mistakes were fixed and remain, with a CTA to practice again', () => {
      attemptDetail.value = buildAttemptDetail({ mode: 'mistakes', score: 3, totalQuestions: 8 })
      mistakesSummary.value = { count: 5 }
      const wrapper = mountPage()

      expect(wrapper.find('.results__mistakes-progress').text()).toBe('Виправлено 3, залишилось 5')
      expect(wrapper.find('.attempt-mode-badge').text()).toBe('Помилки')
      expect(wrapper.find('[href="/quiz/take?mode=mistakes"]').text()).toBe('Ще раз помилки')
    })

    it('drops the CTA once no mistakes remain', () => {
      attemptDetail.value = buildAttemptDetail({ mode: 'mistakes', score: 2, totalQuestions: 2 })
      mistakesSummary.value = { count: 0 }
      const wrapper = mountPage()

      expect(wrapper.find('.results__mistakes-progress').text()).toBe('Виправлено 2, залишилось 0')
      expect(wrapper.find('[href="/quiz/take?mode=mistakes"]').exists()).toBe(false)
      expect(wrapper.find('[href="/quiz/take"]').classes()).toContain('app-button--primary')
    })

    it('offers mistakes practice after a random attempt too, without the progress line', () => {
      mistakesSummary.value = { count: 2 }
      const wrapper = mountPage()

      expect(wrapper.find('.results__mistakes-progress').exists()).toBe(false)
      expect(wrapper.find('.attempt-mode-badge').exists()).toBe(false)
      expect(wrapper.find('[href="/quiz/take?mode=mistakes"]').exists()).toBe(true)
    })

    it('does not query mistakes for a guest', () => {
      authStatus.value = 'unauthenticated'
      mountPage()
      expect(mockUseMistakesSummary).toHaveBeenCalledWith(false)
    })
  })

  it('queries the attempt by route id', () => {
    mountPage()
    expect(mockUseTestAttemptDetail).toHaveBeenCalledWith('attempt-123')
  })

  it('renders skeletons while loading', () => {
    isLoading.value = true
    const wrapper = mountPage()
    expect(wrapper.findAll('.results__skeleton--answer')).toHaveLength(5)
    expect(wrapper.find('.attempt-result-summary').exists()).toBe(false)
  })

  it('renders an error message when the request fails', () => {
    isError.value = true
    const wrapper = mountPage()
    expect(wrapper.find('.results__error').text()).toContain('Не вдалося завантажити результати')
  })

  it('renders nothing in main when there is no data', () => {
    attemptDetail.value = undefined
    const wrapper = mountPage()
    expect(wrapper.find('.attempt-result-summary').exists()).toBe(false)
    expect(wrapper.find('.results__error').exists()).toBe(false)
  })

  it('displays the score percentage', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.attempt-result-summary__score').text()).toBe('85%')
  })

  it('displays correct answers count', () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('17 із 20 правильно')
  })

  it('displays a formatted completion date', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.attempt-result-summary__date').text()).toContain('2026')
  })

  it.each([
    [85, 'attempt-result-summary__score--high'],
    [80, 'attempt-result-summary__score--high'],
    [60, 'attempt-result-summary__score--mid'],
    [50, 'attempt-result-summary__score--mid'],
    [25, 'attempt-result-summary__score--low'],
  ])('applies the right score class for %i%%', (percentage: number, expectedClass: string) => {
    attemptDetail.value = buildAttemptDetail({ percentage })
    const wrapper = mountPage()
    expect(wrapper.find('.attempt-result-summary__score').classes()).toContain(expectedClass)
  })

  it('renders retry and back links', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.app-button--primary').attributes('href')).toBe('/quiz/take')
    expect(wrapper.find('.app-button--secondary').attributes('href')).toBe('/quiz')
  })

  it('does not show the timeout note for a submitted attempt', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.attempt-result-summary__timeout-note').exists()).toBe(false)
  })

  it('explains that only saved answers counted when time ran out', () => {
    attemptDetail.value = buildAttemptDetail({ finishReason: 'timeout' })
    const wrapper = mountPage()
    expect(wrapper.find('.attempt-result-summary__timeout-note').text()).toContain('Час вийшов')
  })

  it('renders the answer review for the attempt answers', () => {
    const wrapper = mountPage()
    expect(wrapper.findAll('.attempt-review__answer')).toHaveLength(2)
  })

  it('does not show the guest banner to a signed-in user', () => {
    const wrapper = mountPage()
    expect(wrapper.find('.guest-prompt').exists()).toBe(false)
  })

  it('shows the generic error for a signed-in user whose request answers 404', () => {
    isError.value = true
    requestError.value = buildApiError(404, 'ATTEMPT_NOT_FOUND')
    const wrapper = mountPage()
    expect(wrapper.find('.results__error').exists()).toBe(true)
    expect(wrapper.find('.guest-prompt').exists()).toBe(false)
  })

  it('lets a signed-in user share the result', () => {
    attemptDetail.value = buildAttemptDetail({ shareToken: 'share-token' })
    const wrapper = mountPage()
    expect(wrapper.findComponent(ShareResult).props()).toEqual({ attemptId: 'attempt-123', shareToken: 'share-token' })
  })

  describe('as a guest', () => {
    beforeEach(() => {
      authStatus.value = 'unauthenticated'
    })

    it('shows the register banner pointing back to this result', () => {
      const wrapper = mountPage()
      expect(wrapper.find('.guest-prompt__title').text()).toBe('Зареєструйтесь, щоб зберегти результат і бачити прогрес')
      const registerHref = wrapper.find('.guest-prompt .app-button--primary').attributes('href')
      expect(registerHref).toBe(`/register?callbackUrl=${encodeURIComponent('/quiz/results/attempt-123')}`)
    })

    it('still shows the score and the answer review', () => {
      const wrapper = mountPage()
      expect(wrapper.find('.attempt-result-summary__score').text()).toBe('85%')
      expect(wrapper.findAll('.attempt-review__answer')).toHaveLength(2)
    })

    it('does not offer sharing', () => {
      expect(mountPage().findComponent(ShareResult).exists()).toBe(false)
    })

    it('hides the history links and the retry button', () => {
      const wrapper = mountPage()
      expect(wrapper.find('.app-header__back').exists()).toBe(false)
      expect(wrapper.find('.attempt-result-summary .app-button').exists()).toBe(false)
    })

    it('tells the guest the result is no longer available when the request answers 404', () => {
      attemptDetail.value = undefined
      isError.value = true
      requestError.value = buildApiError(404, 'ATTEMPT_NOT_FOUND')
      const wrapper = mountPage()
      expect(wrapper.find('.guest-prompt__title').text()).toBe('Результат більше недоступний')
      expect(wrapper.find('.results__error').exists()).toBe(false)
    })

    it('shows the generic error for other failures', () => {
      attemptDetail.value = undefined
      isError.value = true
      requestError.value = { status: 500 }
      const wrapper = mountPage()
      expect(wrapper.find('.results__error').exists()).toBe(true)
      expect(wrapper.find('.guest-prompt').exists()).toBe(false)
    })
  })
})
