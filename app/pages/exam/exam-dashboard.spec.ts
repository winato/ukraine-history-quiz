import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { ExamAttemptSummary, ExamVariantSummary } from '~/api/generated/model'
import AppHeader from '~/components/AppHeader/AppHeader.vue'
import AttemptHistoryList from '~/components/AttemptHistoryList/AttemptHistoryList.vue'
import AttemptHistorySection from '~/components/AttemptHistorySection/AttemptHistorySection.vue'
import ConfirmDialog from '~/components/ConfirmDialog/ConfirmDialog.vue'
import ExamVariantCard from '~/components/ExamVariantCard/ExamVariantCard.vue'
import ExamDashboardPage from './index.vue'

const VARIANTS: Array<ExamVariantSummary> = [
  { slug: 'nmt-2026-demo', title: 'НМТ 2026. Демонстраційний варіант', year: 2026, taskCount: 30, maxPoints: 54, durationSeconds: 3600 },
  { slug: 'nmt-2025-demo', title: 'НМТ 2025. Демонстраційний варіант', year: 2025, taskCount: 30, maxPoints: 54, durationSeconds: 3600, bestScore: 38 },
]

const ATTEMPT: ExamAttemptSummary = {
  id: 'exam-attempt-1',
  variant: { slug: 'nmt-2025-demo', title: 'НМТ 2025. Демонстраційний варіант', year: 2025 },
  score: 38,
  maxScore: 54,
  finishReason: 'submitted',
  startedAt: '2026-03-01T10:00:00.000Z',
  completedAt: '2026-03-01T10:50:00.000Z',
}

const examVariants = ref<Array<ExamVariantSummary> | undefined>(VARIANTS)
const isVariantsLoading = ref(false)
const isVariantsError = ref(false)
const examHistory = ref<Array<ExamAttemptSummary> | undefined>([ATTEMPT])
const isHistoryLoading = ref(false)
const isHistoryError = ref(false)
const mockDeleteAttempt = vi.fn()

vi.mock('~/composables/useExam', () => ({
  useExamVariants: () => ({ data: examVariants, isLoading: isVariantsLoading, isError: isVariantsError }),
  useExamHistory: () => ({
    data: examHistory,
    isLoading: isHistoryLoading,
    isError: isHistoryError,
    hasNextPage: ref(false),
    isFetchingNextPage: ref(false),
    isFetchNextPageError: ref(false),
    fetchNextPage: vi.fn(),
  }),
  useDeleteExamAttempt: () => ({ mutateAsync: mockDeleteAttempt, isPending: ref(false) }),
}))

vi.stubGlobal('definePageMeta', vi.fn())

const mountPage = () =>
  mount(ExamDashboardPage, {
    global: {
      components: { AppHeader, AttemptHistoryList, AttemptHistorySection, ConfirmDialog, ExamVariantCard },
      stubs: {
        Teleport: true,
        HistoryLoadMore: true,
        AttemptFinishInfo: true,
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      },
    },
  })

describe('/exam', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    examVariants.value = VARIANTS
    isVariantsLoading.value = false
    isVariantsError.value = false
    examHistory.value = [ATTEMPT]
    isHistoryLoading.value = false
    isHistoryError.value = false
    mockDeleteAttempt.mockResolvedValue(undefined)
  })

  it('shows a card per variant, newest first, and the source attribution', () => {
    const wrapper = mountPage()
    expect(wrapper.findAll('.exam-variant-card h3').map((title) => title.text())).toEqual([
      'НМТ 2026. Демонстраційний варіант',
      'НМТ 2025. Демонстраційний варіант',
    ])
    expect(wrapper.text()).toContain('Українським центром оцінювання якості освіти')
  })

  it('links back to the mode cards on /dashboard', () => {
    expect(mountPage().find('.app-header__back').attributes('href')).toBe('/dashboard')
  })

  it('lists past attempts linking to their results', () => {
    const attemptLink = mountPage().find('.attempt-history-list__link')
    expect(attemptLink.attributes('href')).toBe('/exam/results/exam-attempt-1')
    expect(attemptLink.text()).toContain('38 / 54')
  })

  it('shows an empty history', () => {
    examHistory.value = []
    expect(mountPage().text()).toContain('Ви ще не проходили повний тест.')
  })

  it('deletes an attempt after confirmation', async () => {
    const wrapper = mountPage()
    await wrapper.get('.attempt-history-list__delete').trigger('click')
    expect(wrapper.find('[role="alertdialog"]').text()).toContain('Результат 38 / 54')

    await wrapper.get('.confirm-dialog__confirm').trigger('click')
    await flushPromises()

    expect(mockDeleteAttempt).toHaveBeenCalledWith({ id: 'exam-attempt-1' })
    expect(wrapper.find('[role="alertdialog"]').exists()).toBe(false)
  })

  it('keeps the dialog open with an error when the delete fails', async () => {
    mockDeleteAttempt.mockRejectedValue(new Error('Network'))
    const wrapper = mountPage()
    await wrapper.get('.attempt-history-list__delete').trigger('click')
    await wrapper.get('.confirm-dialog__confirm').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('Не вдалося видалити результат')
  })

  it('reports failed loads', () => {
    examVariants.value = undefined
    isVariantsError.value = true
    examHistory.value = undefined
    isHistoryError.value = true
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('Не вдалося завантажити варіанти')
    expect(wrapper.text()).toContain('Не вдалося завантажити історію')
  })
})
