import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { mistakesSummarySchema } from '#shared/contract/tests'
import '~~/tests/unit/server/nitro-globals'
import {
  buildFakeQuestions,
  insertFakeAttempt,
  insertFakeCompletedAttempt,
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

const { default: getMistakesSummaryHandler } = await import('./summary.get')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof getMistakesSummaryHandler>[0]
const QUESTIONS = buildFakeQuestions(3)

const minutesAgo = (minutes: number): Date => new Date(NOW.getTime() - minutes * 60_000)

describe('GET /api/tests/mistakes/summary', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(getMistakesSummaryHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('counts the current mistakes in the contract shape', async () => {
    insertFakeCompletedAttempt(USER_ID, minutesAgo(10), [
      { question: QUESTIONS[0]!, isCorrect: false },
      { question: QUESTIONS[1]!, isCorrect: true },
      { question: QUESTIONS[2]!, isCorrect: null },
    ])

    const summary = await getMistakesSummaryHandler(FAKE_EVENT)

    expect(mistakesSummarySchema.strict().parse(summary)).toEqual({ count: 2 })
  })

  it('grades an expired attempt before counting', async () => {
    insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: [QUESTIONS[0]!._id],
      startedAt: minutesAgo(20),
      expiresAt: minutesAgo(10),
      answers: [],
    })

    expect(await getMistakesSummaryHandler(FAKE_EVENT)).toEqual({ count: 1 })
  })
})
