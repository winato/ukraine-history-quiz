import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import {
  buildFakeQuestions,
  getFakeAttempts,
  insertFakeAttempt,
  resetFakeModels,
} from '~~/tests/unit/server/fake-models'

const mockGetServerSession = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: vi.fn() }))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))
vi.mock('~~/server/models/Question', async () => ({
  Question: (await import('~~/tests/unit/server/fake-models')).fakeQuestionModel,
}))

const { default: deleteTestAttemptHandler } = await import('./[id].delete')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof deleteTestAttemptHandler>[0]
const QUESTIONS = buildFakeQuestions(2)

const deleteAttempt = (attemptId: string): ReturnType<typeof deleteTestAttemptHandler> => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attemptId })
  return deleteTestAttemptHandler(FAKE_EVENT)
}

describe('DELETE /api/tests/:id', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    const attempt = insertFakeAttempt({ userId: USER_ID, status: 'completed' })
    await expect(deleteAttempt(attempt._id.toString())).rejects.toMatchObject({ statusCode: 401 })
    expect(getFakeAttempts()).toHaveLength(1)
  })

  it('rejects an invalid attempt ID with 400', async () => {
    await expect(deleteAttempt('not-an-object-id')).rejects.toMatchObject({ statusCode: 400 })
  })

  it('deletes a completed attempt of the current user with 204', async () => {
    const attempt = insertFakeAttempt({ userId: USER_ID, status: 'completed' })

    expect(await deleteAttempt(attempt._id.toString())).toBeNull()

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 204)
    expect(getFakeAttempts()).toHaveLength(0)
  })

  it('abandons an in-progress attempt', async () => {
    const attempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: NOW,
      expiresAt: new Date(NOW.getTime() + 600_000),
    })

    await deleteAttempt(attempt._id.toString())

    expect(getFakeAttempts()).toHaveLength(0)
  })

  it('responds with 404 for another user\'s attempt and keeps it', async () => {
    const attempt = insertFakeAttempt({ status: 'completed' })
    await expect(deleteAttempt(attempt._id.toString())).rejects.toMatchObject({ statusCode: 404 })
    expect(getFakeAttempts()).toHaveLength(1)
    expect(nitroGlobals.setResponseStatus).not.toHaveBeenCalled()
  })
})
