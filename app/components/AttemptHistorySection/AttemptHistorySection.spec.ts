import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import AttemptHistoryList from '~/components/AttemptHistoryList/AttemptHistoryList.vue'
import type { HistoryAttempt } from '~/components/AttemptHistoryList/AttemptHistoryList.types'
import ConfirmDialog from '~/components/ConfirmDialog/ConfirmDialog.vue'
import HistoryLoadMore from '~/components/HistoryLoadMore/HistoryLoadMore.vue'
import AttemptHistorySection from './AttemptHistorySection.vue'

const ATTEMPTS: ReadonlyArray<HistoryAttempt> = [
  { id: 'attempt-1', finishReason: 'submitted', completedAt: '2026-01-15T10:04:12.000Z' },
  { id: 'attempt-2', finishReason: 'timeout', completedAt: '2026-01-14T10:10:00.000Z' },
]

const attempts = ref<ReadonlyArray<HistoryAttempt> | undefined>(ATTEMPTS)
const isLoading = ref(false)
const isFetchNextPageError = ref(false)
const isDeleting = ref(false)
const mockFetchNextPage = vi.fn()
const mockDeleteAttempt = vi.fn()

const mountSection = () =>
  mount(AttemptHistorySection, {
    props: {
      history: {
        data: attempts,
        isLoading,
        isError: ref(false),
        hasNextPage: ref(false),
        isFetchingNextPage: ref(false),
        isFetchNextPageError,
        fetchNextPage: mockFetchNextPage,
      },
      deletion: { mutateAsync: mockDeleteAttempt, isPending: isDeleting },
      describeAttempt: (attempt: HistoryAttempt): string => `балів: ${attempt.id}`,
      toResultPath: (attemptId: string): string => `/results/${attemptId}`,
      emptyTitle: 'Ще немає тестів',
      emptyHint: 'Пройдіть перший тест',
    },
    slots: {
      title: '<template #title="{ attempt }">Назва {{ attempt.id }}</template>',
      badge: '<template #badge="{ attempt }"><i class="badge">{{ attempt.id }}</i></template>',
      score: '<template #score="{ attempt }"><b class="score">{{ attempt.id }}</b></template>',
    },
    global: {
      components: { AttemptHistoryList, ConfirmDialog, HistoryLoadMore },
      stubs: {
        Teleport: true,
        AttemptFinishInfo: true,
        NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
      },
    },
  })

describe('AttemptHistorySection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    attempts.value = ATTEMPTS
    isLoading.value = false
    isFetchNextPageError.value = false
    isDeleting.value = false
    mockFetchNextPage.mockResolvedValue(undefined)
    mockDeleteAttempt.mockResolvedValue(undefined)
  })

  it('names the section by its heading', () => {
    const wrapper = mountSection()
    expect(wrapper.find('h2').text()).toBe('Ваші результати')
    expect(wrapper.find('section').attributes('aria-labelledby')).toBe(wrapper.find('h2').attributes('id'))
  })

  it('passes the attempts and the slots to the list', () => {
    const wrapper = mountSection()
    const attemptLinks = wrapper.findAll('.attempt-history-list__link')
    expect(attemptLinks.map((attemptLink) => attemptLink.attributes('href'))).toEqual([
      '/results/attempt-1',
      '/results/attempt-2',
    ])
    expect(attemptLinks[0]!.find('.attempt-history-list__title').text()).toBe('Назва attempt-1')
    expect(attemptLinks[0]!.find('.badge').text()).toBe('attempt-1')
    expect(attemptLinks[0]!.find('.score').text()).toBe('attempt-1')
  })

  it('follows the query: skeletons first, then the empty state', async () => {
    attempts.value = undefined
    isLoading.value = true
    const wrapper = mountSection()
    expect(wrapper.find('.attempt-history-list__skeleton').exists()).toBe(true)

    attempts.value = []
    isLoading.value = false
    await flushPromises()
    expect(wrapper.find('.attempt-history-list__empty').text()).toContain('Ще немає тестів')
    expect(wrapper.find('.attempt-history-list__empty').text()).toContain('Пройдіть перший тест')
  })

  it('fetches the next page when the list asks for it', async () => {
    isFetchNextPageError.value = true
    await mountSection().find('.history-load-more__retry').trigger('click')
    expect(mockFetchNextPage).toHaveBeenCalledOnce()
  })

  it('deletes an attempt after a confirmation that names it', async () => {
    const wrapper = mountSection()
    expect(wrapper.find('[role="alertdialog"]').exists()).toBe(false)

    await wrapper.find('.attempt-history-list__delete').trigger('click')
    expect(wrapper.find('[role="alertdialog"]').text()).toContain('балів: attempt-1')
    expect(mockDeleteAttempt).not.toHaveBeenCalled()

    await wrapper.find('.confirm-dialog__confirm').trigger('click')
    await flushPromises()
    expect(mockDeleteAttempt).toHaveBeenCalledWith({ id: 'attempt-1' })
    expect(wrapper.find('[role="alertdialog"]').exists()).toBe(false)
  })

  it('disables the dialog while the delete is running', async () => {
    const wrapper = mountSection()
    await wrapper.find('.attempt-history-list__delete').trigger('click')
    isDeleting.value = true
    await flushPromises()
    expect(wrapper.find('.confirm-dialog__confirm').attributes('disabled')).toBeDefined()
  })
})
