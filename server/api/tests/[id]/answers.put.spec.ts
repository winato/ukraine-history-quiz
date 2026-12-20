import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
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

const { default: saveTestAnswerHandler } = await import('./answers.put')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof saveTestAnswerHandler>[0]
const QUESTIONS = buildFakeQuestions(10)
const [FIRST_QUESTION, SECOND_QUESTION] = QUESTIONS

const secondsFromNow = (seconds: number): Date => new Date(NOW.getTime() + seconds * 1000)

const insertActiveAttempt = (attempt: Partial<TestAttemptRecord> = {}): TestAttemptRecord =>
  insertFakeAttempt({
    userId: USER_ID,
    status: 'in_progress',
    questionIds: QUESTIONS.map((question) => question._id),
    startedAt: secondsFromNow(-60),
    expiresAt: secondsFromNow(540),
    ...attempt,
  })

const saveAnswer = (
  attempt: TestAttemptRecord,
  questionId: string,
  selectedOptionIndex: number | null,
): ReturnType<typeof saveTestAnswerHandler> => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
  nitroGlobals.readBody.mockResolvedValue({ questionId, selectedOptionIndex })
  return saveTestAnswerHandler(FAKE_EVENT)
}

const storedAnswers = (): Array<{ questionId: string; selectedOptionIndex: number | null }> =>
  (getFakeAttempts()[0]?.answers ?? []).map((answer) => ({
    questionId: answer.questionId.toString(),
    selectedOptionIndex: answer.selectedOptionIndex,
  }))

describe('PUT /api/tests/:id/answers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    const attempt = insertActiveAttempt()
    await expect(saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 0)).rejects.toMatchObject({
      statusCode: 401,
    })
  })

  it('saves an answer and responds with 204', async () => {
    const attempt = insertActiveAttempt()

    expect(await saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 2)).toBeNull()

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 204)
    expect(storedAnswers()).toEqual([{ questionId: FIRST_QUESTION!._id.toString(), selectedOptionIndex: 2 }])
  })

  it('keeps one answer per question when it changes', async () => {
    const attempt = insertActiveAttempt()
    await saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 2)
    await saveAnswer(attempt, SECOND_QUESTION!._id.toString(), 1)
    await saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 3)

    expect(storedAnswers()).toEqual([
      { questionId: SECOND_QUESTION!._id.toString(), selectedOptionIndex: 1 },
      { questionId: FIRST_QUESTION!._id.toString(), selectedOptionIndex: 3 },
    ])
  })

  it('clears an answer with null', async () => {
    const attempt = insertActiveAttempt()
    await saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 2)
    await saveAnswer(attempt, FIRST_QUESTION!._id.toString(), null)

    expect(storedAnswers()).toEqual([{ questionId: FIRST_QUESTION!._id.toString(), selectedOptionIndex: null }])
  })

  it('responds with 404 for another user\'s attempt', async () => {
    const attempt = insertActiveAttempt({ userId: new mongoose.Types.ObjectId() })
    await expect(saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 0)).rejects.toMatchObject({
      statusCode: 404,
    })
    expect(storedAnswers()).toEqual([])
  })

  it('responds with 400 for a question that is not part of the attempt', async () => {
    const attempt = insertActiveAttempt()
    const foreignQuestionId = new mongoose.Types.ObjectId().toString()
    await expect(saveAnswer(attempt, foreignQuestionId, 0)).rejects.toMatchObject({ statusCode: 400 })
  })

  it('responds with 400 for an option index out of range', async () => {
    const attempt = insertActiveAttempt()
    await expect(saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 4)).rejects.toMatchObject({
      statusCode: 400,
    })
  })

  it('still saves within the grace period after the deadline', async () => {
    const attempt = insertActiveAttempt({ expiresAt: secondsFromNow(-3) })
    await saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 0)
    expect(storedAnswers()).toHaveLength(1)
  })

  it('responds with 409 after the deadline plus grace and finalizes the attempt from saved answers', async () => {
    const attempt = insertActiveAttempt({
      expiresAt: secondsFromNow(-6),
      answers: [{ questionId: FIRST_QUESTION!._id, selectedOptionIndex: 0 }],
    })

    await expect(saveAnswer(attempt, SECOND_QUESTION!._id.toString(), 0)).rejects.toMatchObject({
      statusCode: 409,
      statusMessage: 'Attempt expired',
    })
    expect(getFakeAttempts()[0]).toMatchObject({ status: 'completed', finishReason: 'timeout', score: 1 })
  })

  it('responds with 409 for a submitted attempt', async () => {
    const attempt = insertActiveAttempt({ status: 'completed', finishReason: 'submitted' })
    await expect(saveAnswer(attempt, FIRST_QUESTION!._id.toString(), 0)).rejects.toMatchObject({
      statusCode: 409,
      statusMessage: 'Attempt already completed',
    })
  })
})
