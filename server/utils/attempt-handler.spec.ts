import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FAKE_EVENT,
  GUEST_ID,
  mockConnectToDatabase,
  NOW,
  resetHandlerSpec,
  signOut,
  USER_ID,
  withGuestCookie,
} from '~~/tests/unit/server/handler-harness'
import type { AttemptRequestContext } from '~~/server/utils/attempt-handler'
import type { AttemptOwner } from '~~/server/utils/attempt-owner'

const { defineAttemptHandler } = await import('./attempt-handler')

const mockFinalize = vi.fn(async (_owner: AttemptOwner, _now: Date): Promise<void> => undefined)
const mockInnerHandler = vi.fn(async (_event: unknown, _context: AttemptRequestContext): Promise<string> => 'handled')
const attemptHandler = defineAttemptHandler(mockInnerHandler, { finalize: mockFinalize })
const guestAttemptHandler = defineAttemptHandler(mockInnerHandler, { finalize: mockFinalize, allowGuest: true })

describe('defineAttemptHandler', () => {
  beforeEach(() => {
    resetHandlerSpec()
  })

  it('rejects unauthenticated requests with 401 without touching the database, finalize or the handler', async () => {
    signOut()

    await expect(attemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401, data: { code: 'UNAUTHORIZED' } })
    expect(mockConnectToDatabase).not.toHaveBeenCalled()
    expect(mockFinalize).not.toHaveBeenCalled()
    expect(mockInnerHandler).not.toHaveBeenCalled()
  })

  it('passes the event, the user owner and the request time to the handler and returns its result', async () => {
    expect(await attemptHandler(FAKE_EVENT)).toBe('handled')

    expect(mockConnectToDatabase).toHaveBeenCalledOnce()
    const [event, context] = mockInnerHandler.mock.calls[0] ?? []
    expect(event).toBe(FAKE_EVENT)
    expect(context?.owner).toEqual({ kind: 'user', userId: USER_ID })
    expect(context?.now).toEqual(NOW)
  })

  it('runs finalize for the owner with the same request time, before the handler', async () => {
    const callOrder: Array<string> = []
    mockFinalize.mockImplementationOnce(async () => {
      callOrder.push('finalize')
    })
    mockInnerHandler.mockImplementationOnce(async () => {
      callOrder.push('handler')
      return 'handled'
    })

    await attemptHandler(FAKE_EVENT)

    expect(callOrder).toEqual(['finalize', 'handler'])
    expect(mockFinalize).toHaveBeenCalledWith({ kind: 'user', userId: USER_ID }, NOW)
  })

  it('rejects a guest with 401 unless allowGuest is on', async () => {
    signOut()
    withGuestCookie()

    await expect(attemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
    expect(await guestAttemptHandler(FAKE_EVENT)).toBe('handled')
    expect(mockFinalize).toHaveBeenCalledWith({ kind: 'guest', guestId: GUEST_ID }, NOW)
  })

  it('propagates errors thrown by finalize and by the handler', async () => {
    const finalizeError = new Error('finalize failed')
    mockFinalize.mockRejectedValueOnce(finalizeError)
    await expect(attemptHandler(FAKE_EVENT)).rejects.toBe(finalizeError)

    const handlerError = new Error('boom')
    mockInnerHandler.mockRejectedValueOnce(handlerError)
    await expect(attemptHandler(FAKE_EVENT)).rejects.toBe(handlerError)
  })
})
