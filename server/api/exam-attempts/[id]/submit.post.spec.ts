import { beforeEach, describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import { examAttemptSummarySchema, type ExamAnswer } from '#shared/contract/exams'
import {
  FAKE_EVENT,
  NOW,
  resetHandlerSpec,
  secondsFromNow,
  signOut,
  USER_ID,
} from '~~/tests/unit/server/handler-harness'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { getFakeExamAttempts, insertFakeExamAttempt } from '~~/tests/unit/server/fake-models'
import { SPEC_EXAM_VARIANT, buildKeyAnswer, findSpecTask } from '~~/tests/unit/server/exam-fixtures'
import type { ExamAttemptRecord } from '~~/server/models/ExamAttempt'

const { default: submitExamAttemptHandler } = await import('./submit.post')

const KEY_ANSWERS = SPEC_EXAM_VARIANT.tasks.map(buildKeyAnswer)
const SINGLE_TASK = findSpecTask('single')
const ORDERING_TASK = findSpecTask('ordering')

const insertActiveAttempt = (attempt: Partial<ExamAttemptRecord> = {}): ExamAttemptRecord =>
  insertFakeExamAttempt({ userId: USER_ID, startedAt: secondsFromNow(-600), expiresAt: secondsFromNow(3000), ...attempt })

const submit = (attempt: ExamAttemptRecord, answers: ReadonlyArray<unknown>): ReturnType<typeof submitExamAttemptHandler> => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
  nitroGlobals.readBody.mockResolvedValue({ answers })
  return submitExamAttemptHandler(FAKE_EVENT)
}

describe('POST /api/exam-attempts/:id/submit', () => {
  beforeEach(() => {
    resetHandlerSpec()
  })

  it('rejects unauthenticated requests with 401', async () => {
    signOut()
    await expect(submit(insertActiveAttempt(), KEY_ANSWERS)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('responds with 404 for another user\'s attempt', async () => {
    const attempt = insertActiveAttempt({ userId: new mongoose.Types.ObjectId() })
    await expect(submit(attempt, KEY_ANSWERS)).rejects.toMatchObject({ statusCode: 404 })
  })

  it('grades the key in time with 54 of 54 points', async () => {
    const summary = await submit(insertActiveAttempt(), KEY_ANSWERS)

    expect(examAttemptSummarySchema.strict().safeParse(summary).error?.issues).toBeUndefined()
    expect(summary).toMatchObject({
      variant: { slug: SPEC_EXAM_VARIANT.slug, year: 2026 },
      score: 54,
      maxScore: 54,
      finishReason: 'submitted',
      completedAt: NOW.toISOString(),
    })
    const [storedAttempt] = getFakeExamAttempts()
    expect(storedAttempt).toMatchObject({ status: 'completed', score: 54, maxScore: 54, completedAt: NOW })
    expect(storedAttempt?.answers).toHaveLength(30)
    expect(storedAttempt?.answers.every((answer) => answer.points !== undefined)).toBe(true)
  })

  it('accepts blanks: unanswered tasks score 0', async () => {
    const orderingFirstAndLast: ExamAnswer = {
      taskNumber: ORDERING_TASK.number,
      type: 'ordering',
      eventIndexes: [ORDERING_TASK.answer[0]!, null, null, ORDERING_TASK.answer[3]!],
    }

    const summary = await submit(insertActiveAttempt(), [buildKeyAnswer(SINGLE_TASK), orderingFirstAndLast])

    expect(summary).toMatchObject({ score: 3, maxScore: 54, finishReason: 'submitted' })
    expect(getFakeExamAttempts()[0]?.answers.find((answer) => answer.taskNumber === 21)).toEqual({
      taskNumber: 21,
      type: 'matching',
      points: 0,
    })
  })

  it('accepts an empty submit', async () => {
    expect(await submit(insertActiveAttempt(), [])).toMatchObject({ score: 0, maxScore: 54 })
  })

  it.each([
    ['a duplicate task', [buildKeyAnswer(SINGLE_TASK), buildKeyAnswer(SINGLE_TASK)]],
    ['an answer of the wrong type', [{ taskNumber: ORDERING_TASK.number, type: 'single', optionIndex: 0 }]],
    ['an option out of range', [{ taskNumber: SINGLE_TASK.number, type: 'single', optionIndex: 7 }]],
  ])('responds with 400 for %s', async (_case, answers) => {
    await expect(submit(insertActiveAttempt(), answers)).rejects.toMatchObject({ statusCode: 400 })
    expect(getFakeExamAttempts()[0]?.status).toBe('in_progress')
  })

  it('grades the body of a submit within the grace period as a timeout ending at the deadline', async () => {
    const attempt = insertActiveAttempt({ expiresAt: secondsFromNow(-4) })

    const summary = await submit(attempt, KEY_ANSWERS)

    expect(summary).toMatchObject({ score: 54, finishReason: 'timeout', completedAt: attempt.expiresAt.toISOString() })
  })

  it('ignores a late body and grades the saved answers as a timeout', async () => {
    const attempt = insertActiveAttempt({
      expiresAt: secondsFromNow(-10),
      answers: [buildKeyAnswer(SINGLE_TASK), buildKeyAnswer(ORDERING_TASK)],
    })

    const summary = await submit(attempt, KEY_ANSWERS)

    expect(summary).toMatchObject({ score: 4, finishReason: 'timeout', completedAt: attempt.expiresAt.toISOString() })
  })

  it('returns the stored result for an already completed attempt, whatever the body', async () => {
    const attempt = insertActiveAttempt()
    const firstSummary = await submit(attempt, [buildKeyAnswer(SINGLE_TASK)])

    const repeatedSummary = await submit(attempt, KEY_ANSWERS)

    expect(repeatedSummary).toEqual(firstSummary)
    expect(repeatedSummary.score).toBe(1)
  })

  it('grades concurrent submits once', async () => {
    const attempt = insertActiveAttempt()
    nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
    nitroGlobals.readBody.mockResolvedValueOnce({ answers: KEY_ANSWERS }).mockResolvedValueOnce({ answers: [] })

    const [firstSummary, secondSummary] = await Promise.all([
      submitExamAttemptHandler(FAKE_EVENT),
      submitExamAttemptHandler(FAKE_EVENT),
    ])

    expect(secondSummary).toEqual(firstSummary)
    expect(getFakeExamAttempts()).toHaveLength(1)
  })
})
