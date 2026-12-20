import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import {
  examAttemptDetailSchema,
  examAttemptListResponseSchema,
  examAttemptSummarySchema,
  type ExamAnswer,
} from '#shared/contract/exams'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { getFakeExamAttempts, insertFakeExamAttempt, resetFakeModels } from '~~/tests/unit/server/fake-models'
import { SPEC_EXAM_VARIANT, buildKeyAnswer, findSpecTask } from '~~/tests/unit/server/exam-fixtures'
import { gradeExam } from '~~/server/utils/exam-grading'
import type { ExamAttemptRecord } from '~~/server/models/ExamAttempt'

const mockGetServerSession = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: vi.fn() }))
vi.mock('~~/server/models/ExamAttempt', async () => ({
  ExamAttempt: (await import('~~/tests/unit/server/fake-models')).fakeExamAttemptModel,
}))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))

const { default: getExamAttemptHandler } = await import('./[id].get')
const { default: deleteExamAttemptHandler } = await import('./[id].delete')
const { default: listExamAttemptsHandler } = await import('./index.get')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof getExamAttemptHandler>[0]
const SINGLE_TASK = findSpecTask('single')
const MATCHING_TASK = findSpecTask('matching')
const ORDERING_TASK = findSpecTask('ordering')
const MULTIPLE_TASK = findSpecTask('multiple')

const minutesAgo = (minutes: number): Date => new Date(NOW.getTime() - minutes * 60_000)

const insertCompletedAttempt = (
  answers: ReadonlyArray<ExamAnswer>,
  attempt: Partial<ExamAttemptRecord> = {},
): ExamAttemptRecord => {
  const { gradedAnswers, score, maxScore } = gradeExam(SPEC_EXAM_VARIANT, answers)
  return insertFakeExamAttempt({
    userId: USER_ID,
    status: 'completed',
    finishReason: 'submitted',
    startedAt: minutesAgo(70),
    expiresAt: minutesAgo(10),
    completedAt: minutesAgo(20),
    answers: gradedAnswers,
    score,
    maxScore,
    ...attempt,
  })
}

const withAttemptId = (attempt: ExamAttemptRecord): void => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  resetFakeModels()
  mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  nitroGlobals.getQuery.mockReturnValue({})
})

describe('GET /api/exam-attempts/:id', () => {
  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    withAttemptId(insertCompletedAttempt([]))
    await expect(getExamAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('reviews every task with the user\'s answer, the key and the points, plus section totals', async () => {
    const firstTwoPairs = [MATCHING_TASK.answer[0]!, MATCHING_TASK.answer[1]!, null, null]
    const matchingPartial: ExamAnswer = { taskNumber: MATCHING_TASK.number, type: 'matching', optionIndexes: firstTwoPairs }
    const attempt = insertCompletedAttempt([buildKeyAnswer(SINGLE_TASK), matchingPartial, buildKeyAnswer(MULTIPLE_TASK)])
    withAttemptId(attempt)

    const detail = await getExamAttemptHandler(FAKE_EVENT)

    expect(examAttemptDetailSchema.strict().safeParse(detail).error?.issues).toBeUndefined()
    expect(detail).toMatchObject({ id: attempt._id.toString(), score: 6, maxScore: 54, finishReason: 'submitted' })
    expect(detail.sections).toEqual([
      { type: 'single', firstTaskNumber: 1, lastTaskNumber: 20, score: 1, maxScore: 20 },
      { type: 'matching', firstTaskNumber: 21, lastTaskNumber: 24, score: 2, maxScore: 16 },
      { type: 'ordering', firstTaskNumber: 25, lastTaskNumber: 27, score: 0, maxScore: 9 },
      { type: 'multiple', firstTaskNumber: 28, lastTaskNumber: 30, score: 3, maxScore: 9 },
    ])
    expect(detail.tasks).toHaveLength(30)

    const reviewByNumber = new Map(detail.tasks.map((taskReview) => [taskReview.number, taskReview]))
    expect(reviewByNumber.get(SINGLE_TASK.number)).toMatchObject({
      type: 'single',
      selectedOptionIndex: SINGLE_TASK.answer,
      correctOptionIndex: SINGLE_TASK.answer,
      points: 1,
      maxPoints: 1,
    })
    expect(reviewByNumber.get(MATCHING_TASK.number)).toMatchObject({
      selectedOptionIndexes: firstTwoPairs,
      correctOptionIndexes: MATCHING_TASK.answer,
      points: 2,
      maxPoints: 4,
    })
    expect(reviewByNumber.get(ORDERING_TASK.number)).toMatchObject({
      selectedEventIndexes: [null, null, null, null],
      correctEventIndexes: ORDERING_TASK.answer,
      points: 0,
      maxPoints: 3,
    })
    expect(reviewByNumber.get(MULTIPLE_TASK.number)).toMatchObject({
      markedOptionIndexes: MULTIPLE_TASK.answer,
      correctOptionIndexes: MULTIPLE_TASK.answer,
      points: 3,
    })
    detail.tasks.forEach((taskReview) => {
      expect(taskReview).not.toHaveProperty('answer')
    })
  })

  it('reports the points stored at grading time', async () => {
    const attempt = insertCompletedAttempt([buildKeyAnswer(SINGLE_TASK)])
    const regradedAnswers = attempt.answers.map((answer) =>
      answer.taskNumber === SINGLE_TASK.number ? { ...answer, points: 0 } : answer,
    )
    const storedAttempt = insertFakeExamAttempt({ ...attempt, _id: new mongoose.Types.ObjectId(), answers: regradedAnswers, score: 0 })
    withAttemptId(storedAttempt)

    const detail = await getExamAttemptHandler(FAKE_EVENT)

    expect(detail.score).toBe(0)
    expect(detail.tasks[0]).toMatchObject({ points: 0 })
  })

  it('responds with 409 while the attempt is in progress, without revealing the keys', async () => {
    withAttemptId(insertFakeExamAttempt({ userId: USER_ID, startedAt: NOW }))
    await expect(getExamAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 409 })
  })

  it('responds with 404 for another user\'s attempt', async () => {
    withAttemptId(insertCompletedAttempt([], { userId: new mongoose.Types.ObjectId() }))
    await expect(getExamAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 404 })
  })

  it('responds with 400 for an invalid id', async () => {
    nitroGlobals.getRouterParams.mockReturnValue({ id: 'not-an-id' })
    await expect(getExamAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 400 })
  })
})

describe('GET /api/exam-attempts', () => {
  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(listExamAttemptsHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('lists completed attempts newest first, without the active one or other users\'', async () => {
    const olderAttempt = insertCompletedAttempt([], { completedAt: minutesAgo(60) })
    const newerAttempt = insertCompletedAttempt(SPEC_EXAM_VARIANT.tasks.map(buildKeyAnswer), { completedAt: minutesAgo(5) })
    insertFakeExamAttempt({ userId: USER_ID, startedAt: minutesAgo(1) })
    insertCompletedAttempt([], { userId: new mongoose.Types.ObjectId() })

    const page = await listExamAttemptsHandler(FAKE_EVENT)

    expect(examAttemptListResponseSchema.safeParse(page).error?.issues).toBeUndefined()
    page.items.forEach((summary) => {
      expect(examAttemptSummarySchema.strict().safeParse(summary).error?.issues).toBeUndefined()
    })
    expect(page.items.map((summary) => summary.id)).toEqual([newerAttempt._id.toString(), olderAttempt._id.toString()])
    expect(page.items[0]).toMatchObject({ score: 54, maxScore: 54, variant: { slug: SPEC_EXAM_VARIANT.slug } })
    expect(page.nextCursor).toBeNull()
  })

  it('pages through attempts with the cursor, 10 per page', async () => {
    const attempts = Array.from({ length: 12 }, (_unused, attemptIndex) =>
      insertCompletedAttempt([], { completedAt: minutesAgo(attemptIndex + 1) }),
    )

    const firstPage = await listExamAttemptsHandler(FAKE_EVENT)
    nitroGlobals.getQuery.mockReturnValue({ cursor: firstPage.nextCursor })
    const secondPage = await listExamAttemptsHandler(FAKE_EVENT)

    expect(firstPage.items).toHaveLength(10)
    expect(firstPage.nextCursor).not.toBeNull()
    expect(secondPage.items.map((summary) => summary.id)).toEqual(
      attempts.slice(10).map((attempt) => attempt._id.toString()),
    )
    expect(secondPage.nextCursor).toBeNull()
  })

  it('responds with 400 for a cursor the server did not issue', async () => {
    nitroGlobals.getQuery.mockReturnValue({ cursor: 'forged' })
    await expect(listExamAttemptsHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 400 })
  })
})

describe('DELETE /api/exam-attempts/:id', () => {
  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    withAttemptId(insertCompletedAttempt([]))
    await expect(deleteExamAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
    expect(getFakeExamAttempts()).toHaveLength(1)
  })

  it('deletes a completed attempt and responds with 204', async () => {
    withAttemptId(insertCompletedAttempt([]))

    expect(await deleteExamAttemptHandler(FAKE_EVENT)).toBeNull()

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 204)
    expect(getFakeExamAttempts()).toEqual([])
  })

  it('abandons an in-progress attempt', async () => {
    withAttemptId(insertFakeExamAttempt({ userId: USER_ID, startedAt: NOW }))
    await deleteExamAttemptHandler(FAKE_EVENT)
    expect(getFakeExamAttempts()).toEqual([])
  })

  it('responds with 404 for another user\'s attempt and keeps it', async () => {
    withAttemptId(insertCompletedAttempt([], { userId: new mongoose.Types.ObjectId() }))
    await expect(deleteExamAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 404 })
    expect(getFakeExamAttempts()).toHaveLength(1)
  })
})
