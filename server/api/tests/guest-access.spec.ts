import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { z } from 'zod'
import { questionResponseSchema } from '#shared/contract/questions'
import { submitTestResultSchema, testAttemptSessionSchema } from '#shared/contract/tests'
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

const { default: startHandler } = await import('./start.post')
const { default: getAttemptHandler } = await import('./[id].get')
const { default: saveAnswerHandler } = await import('./[id]/answers.put')
const { default: submitHandler } = await import('./[id]/submit.post')
const { default: deleteHandler } = await import('./[id].delete')
const { default: listHandler } = await import('./index.get')
const { default: mistakesSummaryHandler } = await import('./mistakes/summary.get')

const strictSessionSchema = testAttemptSessionSchema
  .extend({
    questions: z.array(
      questionResponseSchema.extend({ options: z.array(z.strictObject({ text: z.string() })) }).strict(),
    ),
  })
  .strict()

const NOW = new Date('2026-03-01T10:00:00.000Z')
const GUEST_ID = 'guest-1'
const OTHER_GUEST_ID = 'guest-2'
const QUESTIONS = buildFakeQuestions(10)
const FAKE_EVENT = {} as Parameters<typeof startHandler>[0]

const secondsFromNow = (seconds: number): Date => new Date(NOW.getTime() + seconds * 1000)

const actAsGuest = (guestId: string): void => {
  nitroGlobals.getCookie.mockReturnValue('sealed-cookie')
  nitroGlobals.unsealSession.mockResolvedValue({
    data: { guestId, expiresAt: secondsFromNow(3600).toISOString() },
  })
}

const insertGuestAttempt = (attempt: Partial<TestAttemptRecord> = {}): TestAttemptRecord =>
  insertFakeAttempt({
    guestId: GUEST_ID,
    status: 'in_progress',
    questionIds: QUESTIONS.map((question) => question._id),
    startedAt: secondsFromNow(-60),
    expiresAt: secondsFromNow(540),
    ...attempt,
  })

const withAttemptId = (attempt: TestAttemptRecord): void => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
}

describe('attempt endpoints as a guest', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    resetFakeModels(QUESTIONS)
    mockGetServerSession.mockResolvedValue(null)
    actAsGuest(GUEST_ID)
  })

  describe('POST /api/tests/start', () => {
    it('creates an attempt owned by the guest only, without correct answers in the response', async () => {
      const session = await startHandler(FAKE_EVENT)

      expect(strictSessionSchema.safeParse(session).error?.issues).toBeUndefined()
      expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 201)
      const [storedAttempt] = getFakeAttempts()
      expect(storedAttempt).toMatchObject({ guestId: GUEST_ID, status: 'in_progress' })
      expect(storedAttempt).not.toHaveProperty('userId')
    })

    it('resumes the guest\'s active attempt instead of creating a second one', async () => {
      const activeAttempt = insertGuestAttempt()

      const session = await startHandler(FAKE_EVENT)

      expect(session.id).toBe(activeAttempt._id.toString())
      expect(getFakeAttempts()).toHaveLength(1)
    })

    it('answers 403 with a registration prompt once the guest has a completed attempt', async () => {
      insertGuestAttempt({ status: 'completed', score: 3, totalQuestions: 10, completedAt: NOW })

      await expect(startHandler(FAKE_EVENT)).rejects.toMatchObject({
        statusCode: 403,
        message: 'Зареєструйтесь, щоб продовжити',
      })
      expect(getFakeAttempts()).toHaveLength(1)
    })

    it('counts an attempt the guest let expire as completed, so it cannot start another', async () => {
      insertGuestAttempt({ startedAt: secondsFromNow(-700), expiresAt: secondsFromNow(-100) })

      await expect(startHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 403 })
    })

    it('does not count another guest\'s or a user\'s completed attempt against the guest', async () => {
      insertFakeAttempt({ guestId: OTHER_GUEST_ID, status: 'completed', completedAt: NOW })
      insertFakeAttempt({ status: 'completed', completedAt: NOW })

      await startHandler(FAKE_EVENT)

      expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 201)
    })

    it('answers 422 to mistakes mode: a guest has no mistakes to practice', async () => {
      nitroGlobals.readBody.mockResolvedValueOnce({ mode: 'mistakes' })
      await expect(startHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 422 })
    })
  })

  describe('GET /api/tests/:id', () => {
    it('returns the review of the guest\'s completed attempt', async () => {
      const attempt = insertGuestAttempt({
        status: 'completed',
        finishReason: 'submitted',
        score: 0,
        totalQuestions: 10,
        completedAt: NOW,
      })
      withAttemptId(attempt)

      await expect(getAttemptHandler(FAKE_EVENT)).resolves.toMatchObject({ id: attempt._id.toString() })
    })

    it.each([
      ['a user\'s', { userId: new mongoose.Types.ObjectId() }],
      ['another guest\'s', { guestId: OTHER_GUEST_ID }],
    ])('responds 404 for %s attempt', async (_owner, ownerFields) => {
      const attempt = insertFakeAttempt({ ...ownerFields, status: 'completed', completedAt: NOW })
      withAttemptId(attempt)

      await expect(getAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 404 })
    })
  })

  describe('PUT /api/tests/:id/answers', () => {
    it('saves an answer on the guest\'s attempt', async () => {
      const attempt = insertGuestAttempt()
      withAttemptId(attempt)
      nitroGlobals.readBody.mockResolvedValue({ questionId: QUESTIONS[0]!._id.toString(), selectedOptionIndex: 1 })

      await saveAnswerHandler(FAKE_EVENT)

      expect(getFakeAttempts()[0]?.answers).toEqual([{ questionId: QUESTIONS[0]!._id, selectedOptionIndex: 1 }])
    })

    it('responds 404 for another guest\'s attempt and saves nothing', async () => {
      const attempt = insertGuestAttempt({ guestId: OTHER_GUEST_ID })
      withAttemptId(attempt)
      nitroGlobals.readBody.mockResolvedValue({ questionId: QUESTIONS[0]!._id.toString(), selectedOptionIndex: 1 })

      await expect(saveAnswerHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 404 })
      expect(getFakeAttempts()[0]?.answers).toEqual([])
    })
  })

  describe('POST /api/tests/:id/submit', () => {
    it('grades the guest\'s attempt', async () => {
      const attempt = insertGuestAttempt()
      withAttemptId(attempt)
      nitroGlobals.readBody.mockResolvedValue({
        answers: QUESTIONS.map((question) => ({ questionId: question._id.toString(), selectedOptionIndex: 0 })),
      })

      const result = await submitHandler(FAKE_EVENT)

      expect(submitTestResultSchema.strict().safeParse(result).error?.issues).toBeUndefined()
      expect(result).toMatchObject({ score: 10, totalQuestions: 10 })
      expect(getFakeAttempts()[0]).toMatchObject({ guestId: GUEST_ID, status: 'completed' })
    })

    it('responds 404 for another guest\'s attempt', async () => {
      const attempt = insertGuestAttempt({ guestId: OTHER_GUEST_ID })
      withAttemptId(attempt)
      nitroGlobals.readBody.mockResolvedValue({ answers: [] })

      await expect(submitHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 404 })
    })
  })

  describe('user-only endpoints', () => {
    it('answers 401 to the history list', async () => {
      await expect(listHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
    })

    it('answers 401 to the mistakes summary', async () => {
      await expect(mistakesSummaryHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
    })

    it('answers 401 to a delete and keeps the guest\'s attempt', async () => {
      const attempt = insertGuestAttempt()
      withAttemptId(attempt)

      await expect(deleteHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
      expect(getFakeAttempts()).toHaveLength(1)
    })
  })

  describe('with neither a session nor a guest cookie', () => {
    it('answers 401 to start', async () => {
      nitroGlobals.getCookie.mockReturnValue(undefined)
      await expect(startHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
    })
  })
})
