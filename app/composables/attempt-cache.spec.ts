import { QueryClient, type InfiniteData } from '@tanstack/vue-query'
import { describe, expect, it, vi } from 'vitest'
import { historyInfiniteQueryOptions, removeDeletedAttempt } from './attempt-cache'

interface FakeAttempt {
  readonly id: string
}

interface FakePage {
  readonly items: Array<FakeAttempt>
  readonly nextCursor: string | null
}

const HISTORY_QUERY_KEY = ['infinite', 'api', 'fake-attempts']
const detailQueryKey = (attemptId: string): Array<string> => ['api', 'fake-attempts', attemptId]

describe('historyInfiniteQueryOptions', () => {
  const options = historyInfiniteQueryOptions<FakeAttempt, FakePage>()

  it('pages by the last page\'s cursor and stops at a null cursor', () => {
    expect(options.getNextPageParam({ items: [], nextCursor: 'cursor-2' })).toBe('cursor-2')
    expect(options.getNextPageParam({ items: [], nextCursor: null })).toBeUndefined()
  })

  it('flattens the pages into one list in page order', () => {
    const history = {
      pages: [
        { items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'cursor-2' },
        { items: [{ id: 'c' }], nextCursor: null },
      ],
    }

    expect(options.select(history).map((attempt) => attempt.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('removeDeletedAttempt', () => {
  it('drops the attempt from every cached page and its detail, then refetches the history', () => {
    const queryClient = new QueryClient()
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
    queryClient.setQueryData<InfiniteData<FakePage>>(HISTORY_QUERY_KEY, {
      pages: [
        { items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'cursor-2' },
        { items: [{ id: 'c' }], nextCursor: null },
      ],
      pageParams: [undefined, 'cursor-2'],
    })
    queryClient.setQueryData(detailQueryKey('b'), { id: 'b' })
    queryClient.setQueryData(detailQueryKey('c'), { id: 'c' })

    removeDeletedAttempt(queryClient, { historyQueryKey: HISTORY_QUERY_KEY, detailQueryKey: detailQueryKey('b'), attemptId: 'b' })

    const history = queryClient.getQueryData<InfiniteData<FakePage>>(HISTORY_QUERY_KEY)
    expect(history?.pages.map((page) => page.items.map((attempt) => attempt.id))).toEqual([['a'], ['c']])
    expect(history?.pageParams).toEqual([undefined, 'cursor-2'])
    expect(queryClient.getQueryData(detailQueryKey('b'))).toBeUndefined()
    expect(queryClient.getQueryData(detailQueryKey('c'))).toEqual({ id: 'c' })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: HISTORY_QUERY_KEY, exact: true })
  })

  it('leaves an uncached history alone', () => {
    const queryClient = new QueryClient()

    removeDeletedAttempt(queryClient, { historyQueryKey: HISTORY_QUERY_KEY, detailQueryKey: detailQueryKey('b'), attemptId: 'b' })

    expect(queryClient.getQueryData(HISTORY_QUERY_KEY)).toBeUndefined()
  })
})
