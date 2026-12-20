import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import '~~/tests/unit/server/nitro-globals'
import {
  buildFakeQuestions,
  getFakeAttempts,
  insertFakeAttempt,
  resetFakeModels,
} from '~~/tests/unit/server/fake-models'
import type { AttemptRequestContext } from '~~/server/utils/attempt-handler'

const mockGetServerSession = vi.fn()
const mockConnectToDatabase = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: mockConnectToDatabase }))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))
vi.mock('~~/server/models/Question', async () => ({
  Question: (await import('~~/tests/unit/server/fake-models')).fakeQuestionModel,
}))

const { defineAttemptHandler } = await import('./attempt-handler')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const QUESTIONS = buildFakeQuestions(2)

const mockInnerHandler = vi.fn(async (_event: unknown, _context: AttemptRequestContext): Promise<string> => 'handled')
const attemptHandler = defineAttemptHandler(mockInnerHandler)
const FAKE_EVENT = {} as Parameters<typeof attemptHandler>[0]

describe('defineAttemptHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  })

  it('rejects unauthenticated requests with 401 without touching the database or the handler', async () => {
    mockGetServerSession.mockResolvedValue(null)

    await expect(attemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
    expect(mockConnectToDatabase).not.toHaveBeenCalled()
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

  it('times out the user\'s expired attempt before the handler runs', async () => {
    const expiredAttempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: new Date(NOW.getTime() - 700_000),
      expiresAt: new Date(NOW.getTime() - 100_000),
    })
    mockInnerHandler.mockImplementationOnce(async () => {
      expect(getFakeAttempts()[0]).toMatchObject({ status: 'completed', finishReason: 'timeout' })
      return 'handled'
    })

    await attemptHandler(FAKE_EVENT)

    expect(mockInnerHandler).toHaveBeenCalledOnce()
    expect(getFakeAttempts()[0]?._id.equals(expiredAttempt._id)).toBe(true)
  })

  it('leaves other users\' expired attempts alone', async () => {
    insertFakeAttempt({
      status: 'in_progress',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: new Date(NOW.getTime() - 700_000),
      expiresAt: new Date(NOW.getTime() - 100_000),
    })

    await attemptHandler(FAKE_EVENT)

    expect(getFakeAttempts()[0]?.status).toBe('in_progress')
  })

  it('propagates errors thrown by the handler', async () => {
    const handlerError = new Error('boom')
    mockInnerHandler.mockRejectedValueOnce(handlerError)

    await expect(attemptHandler(FAKE_EVENT)).rejects.toBe(handlerError)
  })
})
