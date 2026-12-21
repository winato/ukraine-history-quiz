import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref, Suspense } from 'vue'
import type { SharedResult } from '~/api/generated/model'
import AttemptAnswerReview from '~/components/AttemptAnswerReview/AttemptAnswerReview.vue'
import AttemptResultSummary from '~/components/AttemptResultSummary/AttemptResultSummary.vue'
import type { SharedResultState } from '~/composables/useSharedResult'
import SharedResultPage from './index.vue'

interface SeoMetaInput {
  readonly robots: string
  readonly ogTitle: () => string | undefined
  readonly ogDescription: () => string | undefined
}

const sharedResult = ref<SharedResult | undefined>(undefined)
const state = ref<SharedResultState>('ready')
const mockUseSharedResult = vi.fn()
const mockUseSeoMeta = vi.fn<(seoMeta: SeoMetaInput) => void>()

vi.mock('vue-router', () => ({ useRoute: () => ({ params: { token: 'share-token' } }) }))
vi.mock('~/composables/useSharedResult', () => ({
  useSharedResult: async (shareToken: string) => {
    mockUseSharedResult(shareToken)
    return { sharedResult, state }
  },
}))
vi.stubGlobal('definePageMeta', vi.fn())
vi.stubGlobal('useSeoMeta', mockUseSeoMeta)

// The page awaits its data in setup, so it needs a Suspense around it, as NuxtPage provides
const mountPage = async (): Promise<VueWrapper> => {
  const wrapper = mount(defineComponent({ render: () => h(Suspense, null, { default: () => h(SharedResultPage) }) }), {
    global: { components: { AttemptAnswerReview, AttemptResultSummary } },
  })
  await flushPromises()
  return wrapper
}

const getSeoMeta = (): SeoMetaInput => {
  const seoMeta = mockUseSeoMeta.mock.calls[0]?.[0]
  if (!seoMeta) throw new Error('useSeoMeta was not called')
  return seoMeta
}

describe('SharedResultPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.value = 'ready'
    sharedResult.value = {
      score: 7,
      totalQuestions: 10,
      percentage: 70,
      completedAt: '2026-01-15T10:30:00.000Z',
      answers: [
        {
          questionText: 'Яка столиця України?',
          options: [{ text: 'Львів' }, { text: 'Київ' }],
          selectedOptionIndex: 0,
          correctOptionIndex: 1,
          isCorrect: false,
        },
      ],
    }
  })

  it('shows the score, the date and a link to try the quiz', async () => {
    const wrapper = await mountPage()
    expect(mockUseSharedResult).toHaveBeenCalledWith('share-token')
    expect(wrapper.find('h1').text()).toBe('70%')
    expect(wrapper.text()).toContain('7 із 10 правильно')
    expect(wrapper.find('.attempt-result-summary__date').text()).toContain('2026')
    expect(wrapper.find('.app-button').text()).toBe('Спробувати самому')
    expect(wrapper.find('.app-button').attributes('href')).toBe('/quiz/take')
  })

  it('shows the picked answers against the correct ones', async () => {
    const wrapper = await mountPage()
    expect(wrapper.find('.attempt-review__answer--wrong').text()).toContain('Яка столиця України?')
    expect(wrapper.find('.attempt-review__option--wrong').text()).toContain('Львів')
    expect(wrapper.find('.attempt-review__option--correct').text()).toContain('Київ')
  })

  it('describes the result for link previews and keeps it out of search', async () => {
    await mountPage()
    const { robots, ogTitle, ogDescription } = getSeoMeta()
    expect(robots).toBe('noindex')
    expect(ogTitle()).toContain('70%')
    expect(ogDescription()).toContain('7 із 10 правильно')
  })

  it('says that a revoked or unknown link is invalid', async () => {
    sharedResult.value = undefined
    state.value = 'notFound'
    const wrapper = await mountPage()
    expect(wrapper.find('h1').text()).toBe('Посилання недійсне')
    expect(getSeoMeta().ogTitle()).toBeUndefined()
  })

  it('does not call the link invalid when loading failed', async () => {
    sharedResult.value = undefined
    state.value = 'error'
    const wrapper = await mountPage()
    expect(wrapper.text()).toContain('Не вдалося завантажити результат')
    expect(wrapper.text()).not.toContain('Посилання недійсне')
  })
})
