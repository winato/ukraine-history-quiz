import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { z } from 'zod'
import { questionResponseSchema } from '#shared/contract/questions'
import { testAttemptSessionSchema } from '#shared/contract/tests'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import {
  buildFakeQuestions,
  fakeTestAttemptModel,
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

const { default: startTestAttemptHandler } = await import('./start.post')

// Strict all the way down: a leaked `isCorrect` in a question option fails the parse
const strictSessionSchema = testAttemptSessionSchema
  .extend({
    questions: z.array(
      questionResponseSchema.extend({ options: z.array(z.strictObject({ text: z.string() })) }).strict(),
    ),
  })
  .strict()

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof startTestAttemptHandler>[0]
const QUESTIONS = buildFakeQuestions(12)

const secondsFromNow = (seconds: number): Date => new Date(NOW.getTime() + seconds * 1000)

describe('POST /api/tests/start', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(startTestAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
    expect(getFakeAttempts()).toHaveLength(0)
  })

  it('creates an attempt with 10 questions and no correct answers in the response', async () => {
    const session = await startTestAttemptHandler(FAKE_EVENT)

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 201)
    expect(strictSessionSchema.safeParse(session).error?.issues).toBeUndefined()
    expect(session.questions).toHaveLength(10)
    expect(session.savedAnswers).toEqual([])
    expect(session).toMatchObject({
      startedAt: NOW.toISOString(),
      expiresAt: secondsFromNow(600).toISOString(),
      serverNow: NOW.toISOString(),
    })

    const [storedAttempt] = getFakeAttempts()
    expect(storedAttempt).toMatchObject({ status: 'in_progress', userId: USER_ID })
    expect(storedAttempt?.questionIds?.map(String)).toEqual(session.questions.map((question) => question.id))
  })

  it('takes the attempt length from the runtime config', async () => {
    nitroGlobals.useRuntimeConfig.mockReturnValueOnce({ quizDurationSeconds: 15 })
    const session = await startTestAttemptHandler(FAKE_EVENT)
    expect(session.expiresAt).toBe(secondsFromNow(15).toISOString())
  })

  it('resumes the active attempt with its saved answers and original deadline', async () => {
    const issuedQuestions = QUESTIONS.slice(0, 10).toReversed()
    const activeAttempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: issuedQuestions.map((question) => question._id),
      startedAt: secondsFromNow(-120),
      expiresAt: secondsFromNow(480),
      answers: [{ questionId: issuedQuestions[0]!._id, selectedOptionIndex: 2 }],
    })

    const session = await startTestAttemptHandler(FAKE_EVENT)

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 200)
    expect(session.id).toBe(activeAttempt._id.toString())
    expect(session.questions.map((question) => question.id)).toEqual(
      issuedQuestions.map((question) => question._id.toString()),
    )
    expect(session.savedAnswers).toEqual([
      { questionId: issuedQuestions[0]!._id.toString(), selectedOptionIndex: 2 },
    ])
    expect(session.expiresAt).toBe(secondsFromNow(480).toISOString())
    expect(getFakeAttempts()).toHaveLength(1)
  })

  it('finalizes an expired attempt from its saved answers before starting a new one', async () => {
    const expiredAttempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: QUESTIONS.slice(0, 10).map((question) => question._id),
      startedAt: secondsFromNow(-700),
      expiresAt: secondsFromNow(-100),
      answers: [{ questionId: QUESTIONS[0]!._id, selectedOptionIndex: 0 }],
    })

    const session = await startTestAttemptHandler(FAKE_EVENT)

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 201)
    expect(session.id).not.toBe(expiredAttempt._id.toString())
    const finalizedAttempt = getFakeAttempts().find((attempt) => attempt._id.equals(expiredAttempt._id))
    expect(finalizedAttempt).toMatchObject({
      status: 'completed',
      finishReason: 'timeout',
      score: 1,
      totalQuestions: 10,
      completedAt: expiredAttempt.expiresAt,
    })
  })

  it('responds with 503 when there are no questions', async () => {
    resetFakeModels([])
    await expect(startTestAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 503 })
  })

  it('returns the attempt a parallel request created when the unique index rejects a second one', async () => {
    fakeTestAttemptModel.create.mockImplementationOnce(async (attemptInput) => {
      insertFakeAttempt(attemptInput)
      throw Object.assign(new Error('E11000 duplicate key error'), { code: 11000 })
    })

    const session = await startTestAttemptHandler(FAKE_EVENT)

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 200)
    expect(getFakeAttempts()).toHaveLength(1)
    expect(session.id).toBe(getFakeAttempts()[0]?._id.toString())
  })

  it('rethrows other database errors', async () => {
    fakeTestAttemptModel.create.mockRejectedValueOnce(new Error('connection lost'))
    await expect(startTestAttemptHandler(FAKE_EVENT)).rejects.toThrow('connection lost')
  })
})
