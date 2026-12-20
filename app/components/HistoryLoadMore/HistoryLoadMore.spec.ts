import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import type { HistoryLoadMoreProps } from './HistoryLoadMore.types'
import HistoryLoadMore from './HistoryLoadMore.vue'

type IntersectionCallback = (entries: Array<Pick<IntersectionObserverEntry, 'isIntersecting'>>) => void

// happy-dom has no layout, so the observer is replaced by one the spec triggers by hand
const observerCallbacks: Array<IntersectionCallback> = []
const reportSentinelVisibility = async (isIntersecting: boolean): Promise<void> => {
  observerCallbacks.forEach((callback) => callback([{ isIntersecting }]))
  await nextTick()
}

class FakeIntersectionObserver {
  constructor(callback: IntersectionCallback) {
    observerCallbacks.push(callback)
  }

  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

const DEFAULT_PROPS: HistoryLoadMoreProps = {
  hasNextPage: true,
  isFetchingNextPage: false,
  hasFetchFailed: false,
}

const mountLoadMore = (props: Partial<HistoryLoadMoreProps> = {}) =>
  mount(HistoryLoadMore, { props: { ...DEFAULT_PROPS, ...props } })

describe('HistoryLoadMore', () => {
  beforeEach(() => {
    observerCallbacks.length = 0
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders a sentinel while there are more pages', () => {
    const wrapper = mountLoadMore()
    expect(wrapper.find('.history-load-more__sentinel').exists()).toBe(true)
  })

  it('renders no sentinel on the last page', () => {
    const wrapper = mountLoadMore({ hasNextPage: false })
    expect(wrapper.find('.history-load-more__sentinel').exists()).toBe(false)
  })

  it('asks for the next page when the sentinel scrolls into view', async () => {
    const wrapper = mountLoadMore()
    expect(wrapper.emitted('loadMore')).toBeUndefined()
    await reportSentinelVisibility(true)
    expect(wrapper.emitted('loadMore')).toHaveLength(1)
  })

  it('does not ask again while the page is loading', async () => {
    const wrapper = mountLoadMore({ isFetchingNextPage: true })
    await reportSentinelVisibility(true)
    expect(wrapper.emitted('loadMore')).toBeUndefined()
  })

  it('asks again when the sentinel is still in view after a page loaded', async () => {
    const wrapper = mountLoadMore()
    await reportSentinelVisibility(true)
    await wrapper.setProps({ isFetchingNextPage: true })
    await wrapper.setProps({ isFetchingNextPage: false })
    expect(wrapper.emitted('loadMore')).toHaveLength(2)
  })

  it('shows skeletons and a status message while loading', () => {
    const wrapper = mountLoadMore({ isFetchingNextPage: true })
    expect(wrapper.findAll('.history-load-more__skeleton')).toHaveLength(2)
    expect(wrapper.find('[role="status"]').text()).toBe('Завантажуємо ще тести…')
  })

  it('stops auto-loading after a failure and retries on click', async () => {
    const wrapper = mountLoadMore({ hasFetchFailed: true })
    await reportSentinelVisibility(true)
    expect(wrapper.emitted('loadMore')).toBeUndefined()
    expect(wrapper.find('[role="status"]').text()).toContain('Не вдалося завантажити')

    await wrapper.find('.history-load-more__retry').trigger('click')
    expect(wrapper.emitted('loadMore')).toHaveLength(1)
  })
})
