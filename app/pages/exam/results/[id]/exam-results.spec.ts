import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { ExamAttemptDetail } from '~/api/generated/model'
import AttemptResultSummary from '~/components/AttemptResultSummary/AttemptResultSummary.vue'
import ExamResultsPage from './index.vue'

const STEM = [{ kind: 'text' as const, text: 'Умова' }]

const DETAIL: ExamAttemptDetail = {
  id: 'exam-attempt-1',
  variant: { slug: 'nmt-2025-demo', title: 'НМТ 2025. Демонстраційний варіант', year: 2025 },
  score: 41,
  maxScore: 54,
  finishReason: 'submitted',
  startedAt: '2026-03-01T10:00:00.000Z',
  completedAt: '2026-03-01T10:52:00.000Z',
  sections: [
    { type: 'single', firstTaskNumber: 1, lastTaskNumber: 20, score: 16, maxScore: 20 },
    { type: 'matching', firstTaskNumber: 21, lastTaskNumber: 24, score: 13, maxScore: 16 },
    { type: 'ordering', firstTaskNumber: 25, lastTaskNumber: 27, score: 6, maxScore: 9 },
    { type: 'multiple', firstTaskNumber: 28, lastTaskNumber: 30, score: 6, maxScore: 9 },
  ],
  tasks: [
    {
      number: 1,
      type: 'single',
      stem: STEM,
      maxPoints: 1,
      points: 1,
      options: [{ text: 'А' }, { text: 'Б' }, { text: 'В' }, { text: 'Г' }],
      selectedOptionIndex: 2,
      correctOptionIndex: 2,
    },
  ],
}

const attemptDetail = ref<ExamAttemptDetail | undefined>(undefined)
const isLoading = ref(false)
const isError = ref(false)
const mockUseExamAttemptDetail = vi.fn()

vi.mock('vue-router', () => ({ useRoute: () => ({ params: { id: 'exam-attempt-1' } }) }))
vi.mock('~/composables/useExam', () => ({
  useExamAttemptDetail: (attemptId: string) => {
    mockUseExamAttemptDetail(attemptId)
    return { data: attemptDetail, isLoading, isError }
  },
}))

vi.stubGlobal('definePageMeta', vi.fn())

const mountPage = () =>
  mount(ExamResultsPage, {
    global: {
      components: { AttemptResultSummary },
      stubs: {
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        AppHeader: { template: '<header><slot name="left" /><slot name="right" /></header>' },
        ExamTaskReview: { props: ['review'], template: '<article class="review-stub">{{ review.number }}</article>' },
      },
    },
  })

describe('/exam/results/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    attemptDetail.value = DETAIL
    isLoading.value = false
    isError.value = false
  })

  it('loads the attempt from the route', () => {
    mountPage()
    expect(mockUseExamAttemptDetail).toHaveBeenCalledWith('exam-attempt-1')
  })

  it('shows the score out of 54 and the totals per section', () => {
    const wrapper = mountPage()
    expect(wrapper.find('h1').text()).toBe('41 / 54')
    expect(wrapper.text()).toContain('НМТ 2025. Демонстраційний варіант')
    const sectionRows = wrapper
      .findAll('tbody tr')
      .map((row) => row.findAll('th, td').map((cell) => cell.text()).join(' '))
    expect(sectionRows).toEqual([
      '1–20 Одна правильна відповідь 16 / 20',
      '21–24 Встановлення відповідності 13 / 16',
      '25–27 Встановлення послідовності 6 / 9',
      '28–30 Три правильні відповіді 6 / 9',
    ])
  })

  it('reviews every task and offers to retake the same variant', () => {
    const wrapper = mountPage()
    expect(wrapper.findAll('.review-stub')).toHaveLength(1)
    const retakeLink = wrapper.findAll('a').find((link) => link.text() === 'Пройти цей варіант знову')
    expect(retakeLink?.attributes('href')).toBe('/exam/take?variant=nmt-2025-demo')
  })

  it('explains a timeout', () => {
    attemptDetail.value = { ...DETAIL, finishReason: 'timeout' }
    expect(mountPage().text()).toContain('Час вийшов')
  })

  it('shows skeletons while loading and an error when the attempt cannot be loaded', () => {
    attemptDetail.value = undefined
    isLoading.value = true
    expect(mountPage().find('.exam-results__skeletons').exists()).toBe(true)

    isLoading.value = false
    isError.value = true
    expect(mountPage().text()).toContain('Не вдалося завантажити результат')
  })
})
