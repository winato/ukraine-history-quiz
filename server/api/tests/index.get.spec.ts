import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { testAttemptListResponseSchema, testAttemptSummarySchema } from '#shared/contract/tests'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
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
    nitroGlobals.getQuery.mockReturnValue({})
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

    const { items: attemptSummaries, nextCursor } = await listTestAttemptsHandler(FAKE_EVENT)

    expect(nextCursor).toBeNull()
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

    const {
      items: [timedOutSummary],
    } = await listTestAttemptsHandler(FAKE_EVENT)

    expect(timedOutSummary).toMatchObject({
      score: 1,
      totalQuestions: 2,
      finishReason: 'timeout',
      completedAt: minutesAgo(20).toISOString(),
    })
  })

  describe('pagination', () => {
    const insertCompletedAttempts = (attemptCount: number, completedAt?: Date) =>
      Array.from({ length: attemptCount }, (_unused, attemptIndex) =>
        insertFakeAttempt({
          userId: USER_ID,
          status: 'completed',
          finishReason: 'submitted',
          score: 1,
          totalQuestions: 2,
          completedAt: completedAt ?? minutesAgo(attemptIndex + 1),
        }),
      )

    const listPage = async (cursor?: string) => {
      nitroGlobals.getQuery.mockReturnValue(cursor === undefined ? {} : { cursor })
      return listTestAttemptsHandler(FAKE_EVENT)
    }

    it('returns at most 10 attempts and a cursor that continues where the page ended', async () => {
      const attempts = insertCompletedAttempts(23)
      const expectedIds = attempts.map((attempt) => attempt._id.toString())

      const firstPage = await listPage()
      const secondPage = await listPage(firstPage.nextCursor ?? undefined)
      const thirdPage = await listPage(secondPage.nextCursor ?? undefined)

      expect([firstPage, secondPage, thirdPage].map((page) => page.items.length)).toEqual([10, 10, 3])
      expect(thirdPage.nextCursor).toBeNull()
      expect([...firstPage.items, ...secondPage.items, ...thirdPage.items].map((summary) => summary.id)).toEqual(
        expectedIds,
      )
      expect(testAttemptListResponseSchema.strict().safeParse(firstPage).error?.issues).toBeUndefined()
    })

    it('has no next page when the attempts fit exactly into one page', async () => {
      insertCompletedAttempts(10)
      const firstPage = await listPage()
      expect(firstPage.items).toHaveLength(10)
      expect(firstPage.nextCursor).toBeNull()
    })

    it('neither skips nor repeats attempts completed at the same moment', async () => {
      const attempts = insertCompletedAttempts(12, minutesAgo(5))

      const firstPage = await listPage()
      const secondPage = await listPage(firstPage.nextCursor ?? undefined)

      const listedIds = [...firstPage.items, ...secondPage.items].map((summary) => summary.id)
      expect(listedIds.toSorted()).toEqual(attempts.map((attempt) => attempt._id.toString()).toSorted())
    })

    it('does not shift the next page when an earlier attempt is deleted meanwhile', async () => {
      const attempts = insertCompletedAttempts(15)
      const firstPage = await listPage()
      resetFakeModels(QUESTIONS)
      attempts.slice(1).forEach((attempt) => insertFakeAttempt(attempt))

      const secondPage = await listPage(firstPage.nextCursor ?? undefined)

      expect(secondPage.items.map((summary) => summary.id)).toEqual(
        attempts.slice(10).map((attempt) => attempt._id.toString()),
      )
    })

    it.each(['garbage', Buffer.from('123_not-an-id').toString('base64url'), ''])(
      'rejects the cursor %j with 400',
      async (invalidCursor: string) => {
        await expect(listPage(invalidCursor)).rejects.toMatchObject({ statusCode: 400 })
      },
    )
  })
})
