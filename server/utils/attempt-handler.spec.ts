import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import type { AttemptRequestContext } from '~~/server/utils/attempt-handler'
import type { AttemptOwner } from '~~/server/utils/attempt-owner'

const mockGetServerSession = vi.fn()
const mockConnectToDatabase = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: mockConnectToDatabase }))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))

const { defineAttemptHandler } = await import('./attempt-handler')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const GUEST_ID = 'guest-1'

const mockFinalize = vi.fn(async (_owner: AttemptOwner, _now: Date): Promise<void> => undefined)
const mockInnerHandler = vi.fn(async (_event: unknown, _context: AttemptRequestContext): Promise<string> => 'handled')
const attemptHandler = defineAttemptHandler(mockInnerHandler, { finalize: mockFinalize })
const guestAttemptHandler = defineAttemptHandler(mockInnerHandler, { finalize: mockFinalize, allowGuest: true })
const FAKE_EVENT = {} as Parameters<typeof attemptHandler>[0]

const signInAsGuest = (): void => {
  nitroGlobals.getCookie.mockReturnValue('sealed-guest')
  nitroGlobals.unsealSession.mockResolvedValue({ data: { guestId: GUEST_ID, expiresAt: '2026-03-08T10:00:00.000Z' } })
}

describe('defineAttemptHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
    nitroGlobals.getCookie.mockReturnValue(undefined)
  })

  it('rejects unauthenticated requests with 401 without touching the database, finalize or the handler', async () => {
    mockGetServerSession.mockResolvedValue(null)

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
    mockGetServerSession.mockResolvedValue(null)
    signInAsGuest()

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
