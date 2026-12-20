import { mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, toValue } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import ModeCard from '~/components/ModeCard/ModeCard.vue'
import type { MistakesSummary } from '~/api/generated/model'

import DashboardPage from './index.vue'

const authStatus = ref('authenticated')
const mistakesSummary = ref<MistakesSummary | undefined>(undefined)
const hasMistakesSummaryFailed = ref(false)
const mockSignOut = vi.fn()
const mockDefinePageMeta = vi.fn()
const mistakesQueryEnabled = { getter: (): boolean => true }

vi.mock('~/composables/useQuiz', () => ({
  useMistakesSummary: (isEnabled: MaybeRefOrGetter<boolean>) => {
    mistakesQueryEnabled.getter = (): boolean => toValue(isEnabled)
    return { data: mistakesSummary, isError: hasMistakesSummaryFailed }
  },
}))

vi.stubGlobal('definePageMeta', mockDefinePageMeta)
vi.stubGlobal('useRuntimeConfig', () => ({ app: { baseURL: '/' } }))
vi.stubGlobal('useAuth', () => ({
  status: authStatus,
  signOut: mockSignOut,
  data: ref({ user: { email: 'student@example.com' } }),
}))

const mountPage = () =>
  mount(DashboardPage, {
    global: {
      components: { ModeCard },
      stubs: {
        NuxtLink: RouterLinkStub,
        AppLogo: true,
        AppHeader: { template: '<header><slot name="left" /><slot name="right" /></header>' },
      },
    },
  })

const cardLinkTargets = (wrapper: ReturnType<typeof mountPage>): Array<unknown> =>
  wrapper
    .findAllComponents(RouterLinkStub)
    .filter((link) => link.classes('mode-card'))
    .map((link) => link.props('to'))

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authStatus.value = 'authenticated'
    mistakesSummary.value = undefined
    hasMistakesSummaryFailed.value = false
    mockSignOut.mockResolvedValue(undefined)
  })

  it('is open to users and guests, with its own title', () => {
    mountPage()
    expect(mockDefinePageMeta).toHaveBeenCalledWith({ middleware: 'auth-or-guest', title: 'Режими тренування' })
  })

  it('renders three mode cards with image, title, description and CTA, and no history', () => {
    const wrapper = mountPage()
    const cards = wrapper.findAll('.mode-card')
    expect(cards).toHaveLength(3)
    expect(cards.map((card) => card.find('.mode-card__title').text())).toEqual([
      'Повний тест НМТ',
      'Швидкий квіз',
      'Робота над помилками',
    ])
    expect(cards.every((card) => card.find('img').exists() && card.find('.mode-card__cta').exists())).toBe(true)
    expect(wrapper.text()).not.toContain('Ваші результати')
  })

  describe('signed-in user', () => {
    it('shows the email and signs out to /login', async () => {
      const wrapper = mountPage()
      expect(wrapper.find('.dashboard__email').text()).toBe('student@example.com')
      await wrapper.find('button.dashboard__header-btn').trigger('click')
      expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' })
    })

    it('links the cards to the exam, the quiz page and a mistakes attempt', () => {
      mistakesSummary.value = { count: 2 }
      expect(cardLinkTargets(mountPage())).toEqual(['/exam', '/quiz', '/quiz/take?mode=mistakes'])
    })

    it('loads the mistake count and disables the mistakes card when there are none', () => {
      mistakesSummary.value = { count: 0 }
      const wrapper = mountPage()
      const mistakesCard = wrapper.findAll('.mode-card')[2]!
      expect(mistakesQueryEnabled.getter()).toBe(true)
      expect(mistakesCard.element.tagName).toBe('DIV')
      expect(mistakesCard.find('.mode-card__hint').text()).toContain('неправильно')
    })

    it('says so when the mistake count failed to load', () => {
      hasMistakesSummaryFailed.value = true
      const mistakesCard = mountPage().findAll('.mode-card')[2]!
      expect(mistakesCard.find('.mode-card__hint').text()).toBe('Не вдалося завантажити помилки')
    })
  })

  describe('guest', () => {
    beforeEach(() => {
      authStatus.value = 'unauthenticated'
    })

    it('offers sign-in back to /dashboard instead of the email and sign-out', () => {
      const wrapper = mountPage()
      const loginLink = wrapper.findAllComponents(RouterLinkStub).find((link) => link.text() === 'Увійти')
      expect(loginLink?.props('to')).toBe(`/login?callbackUrl=${encodeURIComponent('/dashboard')}`)
      expect(wrapper.find('.dashboard__email').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('Вийти')
    })

    it('does not ask for the mistake count', () => {
      mountPage()
      expect(mistakesQueryEnabled.getter()).toBe(false)
    })

    it('starts only the quick quiz; exam and mistakes ask to register', () => {
      expect(cardLinkTargets(mountPage())).toEqual([
        `/register?callbackUrl=${encodeURIComponent('/exam')}`,
        '/quiz/take',
        `/register?callbackUrl=${encodeURIComponent('/quiz/take?mode=mistakes')}`,
      ])
    })
  })
})
