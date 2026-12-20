import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { submitTestResultSchema } from '#shared/contract/tests'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import {
  buildFakeQuestions,
  getFakeAttempts,
  insertFakeAttempt,
  resetFakeModels,
} from '~~/tests/unit/server/fake-models'
import type { TestAttemptRecord } from '~~/server/models/TestAttempt'

const mockGetServerSession = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: vi.fn() }))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))
vi.mock('~~/server/models/Question', async () => ({
  Question: (await import('~~/tests/unit/server/fake-models')).fakeQuestionModel,
}))

const { default: submitTestHandler } = await import('./submit.post')

interface SubmittedAnswer {
  readonly questionId: string
  readonly selectedOptionIndex: number | null
}

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof submitTestHandler>[0]
const QUESTIONS = buildFakeQuestions(10)
const QUESTION_IDS = QUESTIONS.map((question) => question._id.toString())

const secondsFromNow = (seconds: number): Date => new Date(NOW.getTime() + seconds * 1000)

const insertActiveAttempt = (attempt: Partial<TestAttemptRecord> = {}): TestAttemptRecord =>
  insertFakeAttempt({
    userId: USER_ID,
    status: 'in_progress',
    questionIds: QUESTIONS.map((question) => question._id),
    startedAt: secondsFromNow(-300),
    expiresAt: secondsFromNow(300),
    ...attempt,
  })

// Option 0 is correct in the fake questions
const answerEvery = (selectedOptionIndex: number | null): Array<SubmittedAnswer> =>
  QUESTION_IDS.map((questionId) => ({ questionId, selectedOptionIndex }))

const submit = (
  attempt: TestAttemptRecord,
  answers: ReadonlyArray<SubmittedAnswer>,
): ReturnType<typeof submitTestHandler> => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
  nitroGlobals.readBody.mockResolvedValue({ answers })
  return submitTestHandler(FAKE_EVENT)
}

describe('POST /api/tests/:id/submit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(submit(insertActiveAttempt(), answerEvery(0))).rejects.toMatchObject({ statusCode: 401 })
  })

  it('responds with 404 for another user\'s attempt', async () => {
    const attempt = insertActiveAttempt({ userId: new mongoose.Types.ObjectId() })
    await expect(submit(attempt, answerEvery(0))).rejects.toMatchObject({ statusCode: 404 })
  })

  it.each([
    ['a missing question', answerEvery(0).slice(1)],
    ['an extra question', [...answerEvery(0), { questionId: new mongoose.Types.ObjectId().toString(), selectedOptionIndex: 0 }]],
    ['a foreign question instead of an issued one', [...answerEvery(0).slice(1), { questionId: new mongoose.Types.ObjectId().toString(), selectedOptionIndex: 0 }]],
    ['a duplicate question', [...answerEvery(0).slice(1), answerEvery(0)[1]!]],
    ['no answers at all', []],
  ])('responds with 400 for %s', async (_case, answers) => {
    await expect(submit(insertActiveAttempt(), answers)).rejects.toMatchObject({ statusCode: 400 })
    expect(getFakeAttempts()[0]?.status).toBe('in_progress')
  })

  it('responds with 400 for an option index out of range', async () => {
    const answers = [{ questionId: QUESTION_IDS[0]!, selectedOptionIndex: 4 }, ...answerEvery(0).slice(1)]
    await expect(submit(insertActiveAttempt(), answers)).rejects.toMatchObject({ statusCode: 400 })
  })

  it('grades the submitted answers in time, counting null as incorrect', async () => {
    const answers = [
      ...answerEvery(0).slice(0, 7),
      { questionId: QUESTION_IDS[7]!, selectedOptionIndex: 1 },
      { questionId: QUESTION_IDS[8]!, selectedOptionIndex: 2 },
      { questionId: QUESTION_IDS[9]!, selectedOptionIndex: null },
    ]

    const submitResult = await submit(insertActiveAttempt(), answers)

    expect(submitTestResultSchema.strict().safeParse(submitResult).error?.issues).toBeUndefined()
    expect(submitResult).toMatchObject({ score: 7, totalQuestions: 10, percentage: 70, finishReason: 'submitted' })
    const [storedAttempt] = getFakeAttempts()
    expect(storedAttempt).toMatchObject({ status: 'completed', completedAt: NOW })
    expect(storedAttempt?.answers.at(-1)).toMatchObject({ selectedOptionIndex: null, isCorrect: false })
  })

  it('grades the body of a submit within the grace period as a timeout ending at the deadline', async () => {
    const attempt = insertActiveAttempt({ expiresAt: secondsFromNow(-4) })

    const submitResult = await submit(attempt, answerEvery(0))

    expect(submitResult).toMatchObject({ score: 10, finishReason: 'timeout' })
    expect(getFakeAttempts()[0]).toMatchObject({ completedAt: attempt.expiresAt })
  })

  it('records a submit exactly at the deadline as submitted', async () => {
    const submitResult = await submit(insertActiveAttempt({ expiresAt: NOW }), answerEvery(0))
    expect(submitResult).toMatchObject({ score: 10, finishReason: 'submitted' })
  })

  it('ignores a late body and grades the saved answers as a timeout', async () => {
    const attempt = insertActiveAttempt({
      expiresAt: secondsFromNow(-10),
      answers: [
        { questionId: QUESTIONS[0]!._id, selectedOptionIndex: 0 },
        { questionId: QUESTIONS[1]!._id, selectedOptionIndex: 0 },
        { questionId: QUESTIONS[2]!._id, selectedOptionIndex: 3 },
      ],
    })

    const submitResult = await submit(attempt, answerEvery(0))

    expect(submitResult).toMatchObject({ score: 2, totalQuestions: 10, finishReason: 'timeout' })
    expect(getFakeAttempts()[0]).toMatchObject({ completedAt: attempt.expiresAt })
  })

  it('returns the stored result for an already completed attempt, whatever the body', async () => {
    const attempt = insertActiveAttempt()
    const firstResult = await submit(attempt, answerEvery(1))

    const repeatedResult = await submit(attempt, [])

    expect(repeatedResult).toEqual(firstResult)
    expect(repeatedResult.score).toBe(0)
  })

  it('grades concurrent submits once', async () => {
    const attempt = insertActiveAttempt()
    nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
    nitroGlobals.readBody
      .mockResolvedValueOnce({ answers: answerEvery(0) })
      .mockResolvedValueOnce({ answers: answerEvery(1) })

    const [firstResult, secondResult] = await Promise.all([
      submitTestHandler(FAKE_EVENT),
      submitTestHandler(FAKE_EVENT),
    ])

    expect(secondResult).toEqual(firstResult)
    expect(getFakeAttempts()).toHaveLength(1)
  })
})
