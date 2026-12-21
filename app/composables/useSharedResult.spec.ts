import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { SharedResult } from '~/api/generated/model'
import { buildApiError } from '~~/tests/unit/api-error'
import { useSharedResult } from './useSharedResult'

const SHARED_RESULT: SharedResult = {
  score: 7,
  totalQuestions: 10,
  percentage: 70,
  completedAt: '2026-01-15T10:30:00.000Z',
  answers: [],
}
const REQUEST_EVENT = {}

const mockUseAsyncData = vi.fn()
const mockUseRequestEvent = vi.fn()
const mockSetResponseStatus = vi.fn()

vi.stubGlobal('useAsyncData', mockUseAsyncData)
vi.stubGlobal('useRequestEvent', mockUseRequestEvent)
vi.stubGlobal('setResponseStatus', mockSetResponseStatus)

describe('useSharedResult', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockUseRequestEvent.mockReturnValue(REQUEST_EVENT)
  })

  it('returns the result and leaves the response status alone', async () => {
    mockUseAsyncData.mockResolvedValue({ data: ref(SHARED_RESULT), error: ref(undefined) })
    const { sharedResult, state } = await useSharedResult('share-token')
    expect(state.value).toBe('ready')
    expect(sharedResult.value).toEqual(SHARED_RESULT)
    expect(mockSetResponseStatus).not.toHaveBeenCalled()
  })

  it.each([
    ['notFound', 404, buildApiError(404, 'SHARED_RESULT_NOT_FOUND')],
    ['error', 500, buildApiError(503, 'DATABASE_UNAVAILABLE')],
  ])('reports %s and sends HTTP %i from the server', async (expectedState, expectedStatus, requestError) => {
    mockUseAsyncData.mockResolvedValue({ data: ref(undefined), error: ref(requestError) })
    const { state } = await useSharedResult('share-token')
    expect(state.value).toBe(expectedState)
    expect(mockSetResponseStatus).toHaveBeenCalledWith(REQUEST_EVENT, expectedStatus)
  })

  it('does not touch the response status in the browser', async () => {
    mockUseRequestEvent.mockReturnValue(undefined)
    mockUseAsyncData.mockResolvedValue({ data: ref(undefined), error: ref(buildApiError(404, 'SHARED_RESULT_NOT_FOUND')) })
    await useSharedResult('share-token')
    expect(mockSetResponseStatus).not.toHaveBeenCalled()
  })
})
