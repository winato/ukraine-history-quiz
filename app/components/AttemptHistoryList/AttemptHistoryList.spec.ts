import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AttemptFinishInfo from '~/components/AttemptFinishInfo/AttemptFinishInfo.vue'
import HistoryLoadMore from '~/components/HistoryLoadMore/HistoryLoadMore.vue'
import AttemptHistoryList from './AttemptHistoryList.vue'
import type { AttemptHistoryListProps, HistoryAttempt } from './AttemptHistoryList.types'

const ATTEMPTS: ReadonlyArray<HistoryAttempt> = [
  { id: 'attempt-1', finishReason: 'submitted', startedAt: '2026-01-15T10:00:00.000Z', completedAt: '2026-01-15T10:04:12.000Z' },
  { id: 'attempt-2', finishReason: 'timeout', startedAt: '2026-01-14T10:00:00.000Z', completedAt: '2026-01-14T10:10:00.000Z' },
]

const mountList = (props: Partial<AttemptHistoryListProps<HistoryAttempt>> = {}) =>
  mount(AttemptHistoryList, {
    props: {
      attempts: ATTEMPTS,
      isLoading: false,
      isError: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      isFetchNextPageError: false,
      toResultPath: (attemptId: string): string => `/results/${attemptId}`,
      emptyTitle: 'Ще немає тестів',
      ...props,
    },
    slots: {
      title: '<template #title="{ attempt }">Назва {{ attempt.id }}</template>',
      badge: '<template #badge="{ attempt }"><i class="badge">{{ attempt.id }}</i></template>',
      score: '<template #score="{ attempt }"><b class="score">{{ attempt.id }}</b></template>',
    },
    global: {
      components: { AttemptFinishInfo, HistoryLoadMore },
      stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } },
    },
  })

describe('AttemptHistoryList', () => {
  it('shows three skeletons while loading', () => {
    const wrapper = mountList({ attempts: undefined, isLoading: true })
    expect(wrapper.findAll('.attempt-history-list__skeleton')).toHaveLength(3)
    expect(wrapper.find('.attempt-history-list').exists()).toBe(false)
  })

  it('shows an error when nothing could be loaded', () => {
    const wrapper = mountList({ attempts: undefined, isError: true })
    expect(wrapper.find('.attempt-history-list__error').text()).toContain('Не вдалося завантажити історію')
  })

  it('keeps the loaded attempts on screen when a later request fails', () => {
    const wrapper = mountList({ isError: true, isFetchNextPageError: true })
    expect(wrapper.find('.attempt-history-list__error').exists()).toBe(false)
    expect(wrapper.findAll('.attempt-history-list__item')).toHaveLength(2)
  })

  it.each([[[]], [undefined]])('shows the empty state for %j, with the hint only when given', (attempts) => {
    const wrapper = mountList({ attempts })
    expect(wrapper.find('.attempt-history-list__empty-title').text()).toBe('Ще немає тестів')
    expect(wrapper.find('.attempt-history-list__empty-hint').exists()).toBe(false)
    expect(mountList({ attempts, emptyHint: 'Пройдіть перший' }).find('.attempt-history-list__empty-hint').text()).toBe(
      'Пройдіть перший',
    )
  })

  it('renders a row per attempt: link to the result, slots, date and how it ended', () => {
    const [submittedLink, timedOutLink] = mountList().findAll('.attempt-history-list__link')
    expect(submittedLink?.attributes('href')).toBe('/results/attempt-1')
    expect(submittedLink?.find('.attempt-history-list__title').text()).toBe('Назва attempt-1')
    expect(submittedLink?.find('.attempt-history-list__meta .badge').text()).toBe('attempt-1')
    expect(submittedLink?.find('.score').text()).toBe('attempt-1')
    expect(submittedLink?.find('.attempt-history-list__date').text()).toContain('15 січня 2026')
    expect(submittedLink?.text()).toContain('за 4:12')
    expect(timedOutLink?.text()).toContain('Час вийшов')
  })

  it('asks to delete the attempt of the clicked row, from a labelled button outside the link', async () => {
    const wrapper = mountList()
    const deleteButtons = wrapper.findAll('.attempt-history-list__delete')
    expect(deleteButtons).toHaveLength(2)
    expect(wrapper.find('.attempt-history-list__link button').exists()).toBe(false)
    expect(deleteButtons[1]?.attributes('aria-label')).toContain('Видалити результат від 14 січня 2026')

    await deleteButtons[1]?.trigger('click')
    expect(wrapper.emitted('deleteRequested')).toEqual([[ATTEMPTS[1]]])
  })

  it('passes on the request for the next page', async () => {
    const wrapper = mountList({ isFetchNextPageError: true })
    await wrapper.find('.history-load-more__retry').trigger('click')
    expect(wrapper.emitted('loadMore')).toHaveLength(1)
  })
})
