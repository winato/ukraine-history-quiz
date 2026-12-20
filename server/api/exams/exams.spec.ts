import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { examAttemptSessionSchema, examVariantListSchema, examVariantSummarySchema } from '#shared/contract/exams'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { getFakeExamAttempts, insertFakeExamAttempt, resetFakeModels } from '~~/tests/unit/server/fake-models'
import { SPEC_EXAM_VARIANT, buildKeyAnswer } from '~~/tests/unit/server/exam-fixtures'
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

const { default: listExamVariantsHandler } = await import('./index.get')
const { default: startExamAttemptHandler } = await import('./[slug]/start.post')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const FAKE_EVENT = {} as Parameters<typeof startExamAttemptHandler>[0]
const SLUG = SPEC_EXAM_VARIANT.slug
const OTHER_SLUG = 'nmt-2025-demo'

const secondsFromNow = (seconds: number): Date => new Date(NOW.getTime() + seconds * 1000)

const insertExamAttempt = (attempt: Partial<ExamAttemptRecord> = {}): ExamAttemptRecord =>
  insertFakeExamAttempt({ userId: USER_ID, startedAt: secondsFromNow(-600), expiresAt: secondsFromNow(3000), ...attempt })

const insertCompletedAttempt = (variantSlug: string, score: number): ExamAttemptRecord =>
  insertExamAttempt({
    variantSlug,
    status: 'completed',
    finishReason: 'submitted',
    score,
    maxScore: 54,
    completedAt: secondsFromNow(-60),
  })

const startExam = (slug: string, body?: unknown): ReturnType<typeof startExamAttemptHandler> => {
  nitroGlobals.getRouterParams.mockReturnValue({ slug })
  nitroGlobals.readBody.mockResolvedValue(body)
  return startExamAttemptHandler(FAKE_EVENT)
}

const actAsGuest = (): void => {
  mockGetServerSession.mockResolvedValue(null)
  nitroGlobals.getCookie.mockReturnValue('sealed-cookie')
  nitroGlobals.unsealSession.mockResolvedValue({
    data: { guestId: 'guest-1', expiresAt: secondsFromNow(3600).toISOString() },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  resetFakeModels()
  mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
  nitroGlobals.getCookie.mockReturnValue(undefined)
})

describe('GET /api/exams', () => {
  it('rejects unauthenticated requests and guests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(listExamVariantsHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })

    actAsGuest()
    await expect(listExamVariantsHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('lists every variant, newest first, with 30 tasks, 54 points and the configured duration', async () => {
    const variants = await listExamVariantsHandler(FAKE_EVENT)

    expect(examVariantListSchema.safeParse(variants).error?.issues).toBeUndefined()
    variants.forEach((variant) => {
      expect(examVariantSummarySchema.strict().safeParse(variant).error?.issues).toBeUndefined()
    })
    expect(variants.map((variant) => variant.year)).toEqual([2026, 2025, 2024, 2023])
    expect(variants[0]).toEqual({
      slug: SLUG,
      title: SPEC_EXAM_VARIANT.title,
      year: 2026,
      taskCount: 30,
      maxPoints: 54,
      durationSeconds: 3600,
    })
  })

  it('marks the active attempt and the best score per variant, ignoring other users', async () => {
    const activeAttempt = insertExamAttempt({ variantSlug: OTHER_SLUG })
    insertCompletedAttempt(SLUG, 20)
    insertCompletedAttempt(SLUG, 41)
    insertCompletedAttempt(SLUG, 33)
    insertFakeExamAttempt({ variantSlug: 'nmt-2024-demo', status: 'completed', score: 50, maxScore: 54, completedAt: NOW })

    const variants = await listExamVariantsHandler(FAKE_EVENT)
    const variantBySlug = new Map(variants.map((variant) => [variant.slug, variant]))

    expect(variantBySlug.get(SLUG)).toMatchObject({ bestScore: 41 })
    expect(variantBySlug.get(SLUG)).not.toHaveProperty('activeAttemptId')
    expect(variantBySlug.get(OTHER_SLUG)).toMatchObject({ activeAttemptId: activeAttempt._id.toString() })
    expect(variantBySlug.get(OTHER_SLUG)).not.toHaveProperty('bestScore')
    expect(variantBySlug.get('nmt-2024-demo')).not.toHaveProperty('bestScore')
  })

  it('does not report an attempt past its deadline as active', async () => {
    insertExamAttempt({ expiresAt: secondsFromNow(-10) })

    const [newestVariant] = await listExamVariantsHandler(FAKE_EVENT)

    expect(newestVariant).not.toHaveProperty('activeAttemptId')
    expect(newestVariant).toMatchObject({ bestScore: 0 })
  })
})

describe('POST /api/exams/:slug/start', () => {
  it('rejects unauthenticated requests and guests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(startExam(SLUG)).rejects.toMatchObject({ statusCode: 401 })

    actAsGuest()
    await expect(startExam(SLUG)).rejects.toMatchObject({ statusCode: 401 })
    expect(getFakeExamAttempts()).toEqual([])
  })

  it('responds with 404 for an unknown variant and 400 for an invalid slug', async () => {
    await expect(startExam('nmt-1999-demo')).rejects.toMatchObject({ statusCode: 404 })
    await expect(startExam('NMT 2026')).rejects.toMatchObject({ statusCode: 400 })
    expect(getFakeExamAttempts()).toEqual([])
  })

  it('creates an attempt with a one-hour deadline and the variant\'s tasks without keys', async () => {
    const session = await startExam(SLUG)

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 201)
    expect(examAttemptSessionSchema.strict().safeParse(session).error?.issues).toBeUndefined()
    expect(session).toMatchObject({
      variant: { slug: SLUG, title: SPEC_EXAM_VARIANT.title, year: 2026 },
      savedAnswers: [],
      startedAt: NOW.toISOString(),
      expiresAt: secondsFromNow(3600).toISOString(),
      serverNow: NOW.toISOString(),
    })
    expect(session.tasks).toHaveLength(30)
    expect(session.tasks.map((task) => task.maxPoints).reduce((total, points) => total + points, 0)).toBe(54)
    session.tasks.forEach((task) => {
      expect(task).not.toHaveProperty('answer')
    })
    expect(getFakeExamAttempts()).toEqual([
      expect.objectContaining({ userId: USER_ID, variantSlug: SLUG, status: 'in_progress', answers: [] }),
    ])
  })

  it('resumes the active attempt on the same variant with its saved answers', async () => {
    const [firstTask] = SPEC_EXAM_VARIANT.tasks
    const savedAnswer = buildKeyAnswer(firstTask!)
    const activeAttempt = insertExamAttempt({ answers: [savedAnswer] })

    const session = await startExam(SLUG)

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 200)
    expect(session).toMatchObject({
      id: activeAttempt._id.toString(),
      savedAnswers: [savedAnswer],
      expiresAt: activeAttempt.expiresAt.toISOString(),
    })
    expect(getFakeExamAttempts()).toHaveLength(1)
  })

  it('responds with 409 for an active attempt on another variant', async () => {
    insertExamAttempt({ variantSlug: OTHER_SLUG })

    await expect(startExam(SLUG)).rejects.toMatchObject({ statusCode: 409 })
    expect(getFakeExamAttempts()).toHaveLength(1)
  })

  it('grades the active attempt on another variant from its saved answers when asked to, then starts', async () => {
    const otherVariantFirstAnswer = { taskNumber: 1, type: 'single' as const, optionIndex: 0 }
    const activeAttempt = insertExamAttempt({ variantSlug: OTHER_SLUG, answers: [otherVariantFirstAnswer] })

    const session = await startExam(SLUG, { finishActiveAttempt: true })

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 201)
    expect(session.variant.slug).toBe(SLUG)
    const [finishedAttempt, newAttempt] = getFakeExamAttempts()
    expect(finishedAttempt).toMatchObject({
      _id: activeAttempt._id,
      status: 'completed',
      finishReason: 'submitted',
      maxScore: 54,
      completedAt: NOW,
    })
    expect(finishedAttempt?.answers).toHaveLength(30)
    expect(newAttempt).toMatchObject({ variantSlug: SLUG, status: 'in_progress' })
  })

  it('times out an attempt past its deadline and starts a new one', async () => {
    const expiredAttempt = insertExamAttempt({ expiresAt: secondsFromNow(-10) })

    const session = await startExam(SLUG)

    expect(session.id).not.toBe(expiredAttempt._id.toString())
    expect(getFakeExamAttempts()[0]).toMatchObject({
      status: 'completed',
      finishReason: 'timeout',
      score: 0,
      completedAt: expiredAttempt.expiresAt,
    })
  })
})
