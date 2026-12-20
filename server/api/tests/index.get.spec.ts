import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { testAttemptSummarySchema } from '#shared/contract/tests'
import '~~/tests/unit/server/nitro-globals'
import { buildFakeQuestions, insertFakeAttempt, resetFakeModels } from '~~/tests/unit/server/fake-models'

const mockGetServerSession = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: vi.fn() }))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))
vi.mock('~~/server/models/Question', async () => ({
  Question: (await import('~~/tests/unit/server/fake-models')).fakeQuestionModel,
}))

const { default: listTestAttemptsHandler } = await import('./index.get')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof listTestAttemptsHandler>[0]
const QUESTIONS = buildFakeQuestions(2)

const minutesAgo = (minutes: number): Date => new Date(NOW.getTime() - minutes * 60_000)

describe('GET /api/tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(listTestAttemptsHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('lists completed and legacy attempts newest first, without the active one or other users\'', async () => {
    const legacyAttempt = insertFakeAttempt({ userId: USER_ID, score: 1, totalQuestions: 2, completedAt: minutesAgo(60) })
    const submittedAttempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'completed',
      finishReason: 'submitted',
      startedAt: minutesAgo(15),
      score: 2,
      totalQuestions: 2,
      completedAt: minutesAgo(10),
    })
    insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: minutesAgo(1),
      expiresAt: new Date(NOW.getTime() + 540_000),
    })
    insertFakeAttempt({ status: 'completed', score: 0, totalQuestions: 2, completedAt: minutesAgo(5) })

    const attemptSummaries = await listTestAttemptsHandler(FAKE_EVENT)

    expect(attemptSummaries.map((summary) => summary.id)).toEqual([
      submittedAttempt._id.toString(),
      legacyAttempt._id.toString(),
    ])
    expect(attemptSummaries[1]).toMatchObject({ finishReason: 'submitted', percentage: 50 })
    attemptSummaries.forEach((summary) => {
      expect(testAttemptSummarySchema.strict().safeParse(summary).error?.issues).toBeUndefined()
    })
  })

  it('lists an expired attempt as a timeout once it is finalized', async () => {
    insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: minutesAgo(30),
      expiresAt: minutesAgo(20),
      answers: [{ questionId: QUESTIONS[0]!._id, selectedOptionIndex: 0 }],
    })

    const [timedOutSummary] = await listTestAttemptsHandler(FAKE_EVENT)

    expect(timedOutSummary).toMatchObject({
      score: 1,
      totalQuestions: 2,
      finishReason: 'timeout',
      completedAt: minutesAgo(20).toISOString(),
    })
  })
})
