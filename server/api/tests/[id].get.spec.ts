import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { z } from 'zod'
import { answerDetailSchema, testAttemptDetailSchema } from '#shared/contract/tests'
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

const { default: getTestAttemptHandler } = await import('./[id].get')

const strictDetailSchema = testAttemptDetailSchema
  .extend({
    answers: z.array(
      answerDetailSchema.extend({ options: z.array(z.strictObject({ text: z.string() })) }).strict(),
    ),
  })
  .strict()

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof getTestAttemptHandler>[0]
const QUESTIONS = buildFakeQuestions(2)
const [FIRST_QUESTION, SECOND_QUESTION] = QUESTIONS

const getAttempt = (attemptId: mongoose.Types.ObjectId): ReturnType<typeof getTestAttemptHandler> => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attemptId.toString() })
  return getTestAttemptHandler(FAKE_EVENT)
}

describe('GET /api/tests/:id', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  })

  it('responds with 409 while the attempt is in progress, so correct answers stay hidden', async () => {
    const attempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: NOW,
      expiresAt: new Date(NOW.getTime() + 600_000),
    })
    await expect(getAttempt(attempt._id)).rejects.toMatchObject({ statusCode: 409 })
  })

  it('responds with 404 for another user\'s attempt', async () => {
    const attempt = insertFakeAttempt({ status: 'completed', score: 0, totalQuestions: 2, completedAt: NOW })
    await expect(getAttempt(attempt._id)).rejects.toMatchObject({ statusCode: 404 })
  })

  it('returns the review of a completed attempt, with an unanswered question as null', async () => {
    const attempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'completed',
      finishReason: 'timeout',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: new Date(NOW.getTime() - 600_000),
      expiresAt: NOW,
      completedAt: NOW,
      score: 1,
      totalQuestions: 2,
      answers: [
        { questionId: FIRST_QUESTION!._id, selectedOptionIndex: 0, isCorrect: true },
        { questionId: SECOND_QUESTION!._id, selectedOptionIndex: null, isCorrect: false },
      ],
    })

    const attemptDetail = await getAttempt(attempt._id)

    expect(strictDetailSchema.safeParse(attemptDetail).error?.issues).toBeUndefined()
    expect(attemptDetail).toMatchObject({ score: 1, totalQuestions: 2, percentage: 50, finishReason: 'timeout' })
    expect(attemptDetail.answers[1]).toMatchObject({
      questionText: SECOND_QUESTION!.text,
      selectedOptionIndex: null,
      correctOptionIndex: 0,
      isCorrect: false,
    })
  })

  it('maps a legacy attempt without status as submitted', async () => {
    const attempt = insertFakeAttempt({
      userId: USER_ID,
      score: 1,
      totalQuestions: 1,
      completedAt: NOW,
      answers: [{ questionId: FIRST_QUESTION!._id, selectedOptionIndex: 0, isCorrect: true }],
    })

    const attemptDetail = await getAttempt(attempt._id)

    expect(strictDetailSchema.safeParse(attemptDetail).error?.issues).toBeUndefined()
    expect(attemptDetail.finishReason).toBe('submitted')
    expect(attemptDetail).not.toHaveProperty('startedAt')
  })

  it('finalizes an expired attempt first and returns its result', async () => {
    const attempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: new Date(NOW.getTime() - 700_000),
      expiresAt: new Date(NOW.getTime() - 100_000),
      answers: [{ questionId: SECOND_QUESTION!._id, selectedOptionIndex: 0 }],
    })

    const attemptDetail = await getAttempt(attempt._id)

    expect(attemptDetail).toMatchObject({ score: 1, finishReason: 'timeout' })
    expect(attemptDetail.answers.map((answer) => answer.selectedOptionIndex)).toEqual([null, 0])
  })
})
