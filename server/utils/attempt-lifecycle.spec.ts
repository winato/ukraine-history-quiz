import { beforeEach, describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import type { Model } from 'mongoose'
import '~~/tests/unit/server/nitro-globals'
import {
  fakeTestAttemptModel,
  getFakeAttempts,
  insertFakeAttempt,
  resetFakeModels,
} from '~~/tests/unit/server/fake-models'
import type { CompletedTestAttempt, TestAttemptDocument, TestAttemptRecord } from '~~/server/models/TestAttempt'
import {
  type TimedAttempt,
  SUBMIT_GRACE_SECONDS,
  addSeconds,
  completeOnce,
  findExpiredAttempts,
  getExpiryCutoff,
  isPastSubmitDeadline,
  notAcceptingAnswers,
  replaceSavedAnswer,
  resolveFinishReason,
} from './attempt-lifecycle'

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
// The fake answers the queries the lifecycle sends; it isn't a full Mongoose model
const ATTEMPT_MODEL = fakeTestAttemptModel as unknown as Model<TestAttemptDocument>

const secondsFromNow = (seconds: number): Date => addSeconds(NOW, seconds)

const insertActiveAttempt = (
  expiresAt: Date,
  attempt: Partial<TestAttemptRecord> = {},
): TestAttemptRecord & TimedAttempt => ({
  ...insertFakeAttempt({ userId: USER_ID, status: 'in_progress', startedAt: secondsFromNow(-600), expiresAt, ...attempt }),
  expiresAt,
})

describe('deadline helpers', () => {
  it('adds and subtracts seconds without touching the input date', () => {
    expect(addSeconds(NOW, 90)).toEqual(new Date('2026-03-01T10:01:30.000Z'))
    expect(addSeconds(NOW, -1)).toEqual(new Date('2026-03-01T09:59:59.000Z'))
    expect(NOW).toEqual(new Date('2026-03-01T10:00:00.000Z'))
  })

  it('puts the expiry cutoff the grace period before now', () => {
    expect(getExpiryCutoff(NOW)).toEqual(secondsFromNow(-SUBMIT_GRACE_SECONDS))
  })

  it('is past the submit deadline only after deadline plus grace', () => {
    expect(isPastSubmitDeadline({ expiresAt: secondsFromNow(-SUBMIT_GRACE_SECONDS) }, NOW)).toBe(false)
    expect(isPastSubmitDeadline({ expiresAt: secondsFromNow(-SUBMIT_GRACE_SECONDS - 1) }, NOW)).toBe(true)
  })

  it('records a submit after the deadline, grace included, as a timeout', () => {
    expect(resolveFinishReason(secondsFromNow(0), NOW)).toBe('submitted')
    expect(resolveFinishReason(secondsFromNow(1), NOW)).toBe('submitted')
    expect(resolveFinishReason(secondsFromNow(-1), NOW)).toBe('timeout')
  })
})

describe('findExpiredAttempts', () => {
  beforeEach(() => {
    resetFakeModels()
  })

  it('finds the owner\'s in-progress attempts past deadline plus grace', async () => {
    const expiredAttempt = insertActiveAttempt(secondsFromNow(-6))
    insertActiveAttempt(secondsFromNow(-4))
    insertActiveAttempt(secondsFromNow(-60), { userId: new mongoose.Types.ObjectId() })
    insertFakeAttempt({ userId: USER_ID, status: 'completed', expiresAt: secondsFromNow(-60) })

    const expiredAttempts = await findExpiredAttempts<TestAttemptDocument, TestAttemptRecord>(
      ATTEMPT_MODEL,
      { userId: USER_ID },
      NOW,
    )

    expect(expiredAttempts.map((attempt) => attempt._id)).toEqual([expiredAttempt._id])
  })
})

describe('completeOnce', () => {
  beforeEach(() => {
    resetFakeModels()
  })

  it('stores the graded fields with status, finish reason and completion time', async () => {
    const attempt = insertActiveAttempt(secondsFromNow(60))

    const completedAttempt = await completeOnce<TestAttemptDocument, CompletedTestAttempt>(ATTEMPT_MODEL, attempt, {
      finishReason: 'submitted',
      now: NOW,
      gradedFields: { score: 3 },
    })

    expect(completedAttempt).toMatchObject({ status: 'completed', finishReason: 'submitted', completedAt: NOW, score: 3 })
    expect(getFakeAttempts()[0]).toMatchObject({ status: 'completed', score: 3 })
  })

  it('ends a timed-out attempt at its deadline, however late it is finalized', async () => {
    const attempt = insertActiveAttempt(secondsFromNow(-600))

    const completedAttempt = await completeOnce<TestAttemptDocument, CompletedTestAttempt>(ATTEMPT_MODEL, attempt, {
      finishReason: 'timeout',
      now: NOW,
      gradedFields: {},
    })

    expect(completedAttempt.completedAt).toEqual(attempt.expiresAt)
  })

  it('grades once: a second completion gets the stored result, not its own', async () => {
    const attempt = insertActiveAttempt(secondsFromNow(60))
    const complete = (score: number): Promise<CompletedTestAttempt> =>
      completeOnce<TestAttemptDocument, CompletedTestAttempt>(ATTEMPT_MODEL, attempt, {
        finishReason: 'submitted',
        now: NOW,
        gradedFields: { score },
      })

    await complete(3)
    const secondResult = await complete(9)

    expect(secondResult.score).toBe(3)
    expect(getFakeAttempts()[0]).toMatchObject({ score: 3 })
  })

  it('answers 404 when the attempt is gone, with the caller\'s message', async () => {
    const vanishedAttempt = { _id: new mongoose.Types.ObjectId(), expiresAt: secondsFromNow(60) }

    await expect(
      completeOnce(ATTEMPT_MODEL, vanishedAttempt, {
        finishReason: 'submitted',
        now: NOW,
        gradedFields: {},
        notFound: { statusMessage: 'Exam attempt not found' },
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'Exam attempt not found',
      data: { code: 'ATTEMPT_NOT_FOUND' },
    })
  })
})

describe('notAcceptingAnswers', () => {
  it.each([
    ['timeout', 'ATTEMPT_EXPIRED'],
    ['submitted', 'ATTEMPT_COMPLETED'],
  ] as const)('answers a %s attempt with %s', (finishReason, code) => {
    expect(notAcceptingAnswers({ finishReason })).toMatchObject({ data: { code } })
  })
})

describe('replaceSavedAnswer', () => {
  const QUESTION_ID = new mongoose.Types.ObjectId()
  const OTHER_ANSWER = { questionId: new mongoose.Types.ObjectId(), selectedOptionIndex: 3 }
  const NEW_ANSWER = { questionId: QUESTION_ID, selectedOptionIndex: 1 }
  const SAVED_ANSWERS = [{ questionId: QUESTION_ID, selectedOptionIndex: 0 }, OTHER_ANSWER]

  beforeEach(() => resetFakeModels())

  const saveNewAnswer = (attempt: TimedAttempt): Promise<boolean> =>
    replaceSavedAnswer(ATTEMPT_MODEL, attempt, { answer: NEW_ANSWER, keyField: 'questionId', now: NOW })

  it('replaces the earlier answer to the same question and keeps the others', async () => {
    const attempt = insertActiveAttempt(secondsFromNow(60), { answers: SAVED_ANSWERS })

    expect(await saveNewAnswer(attempt)).toBe(true)
    expect(getFakeAttempts()[0]?.answers).toEqual([OTHER_ANSWER, NEW_ANSWER])
  })

  it('compares the stored answers by the key field', async () => {
    await saveNewAnswer(insertActiveAttempt(secondsFromNow(60)))

    const [, pipeline] = fakeTestAttemptModel.updateOne.mock.lastCall ?? []
    expect(pipeline?.[0].$set.answers.$concatArrays[0]).toEqual({
      $filter: { input: '$answers', cond: { $ne: ['$$this.questionId', QUESTION_ID] } },
    })
  })

  it('saves nothing once the attempt is completed or past deadline plus grace', async () => {
    const completedAttempt = insertActiveAttempt(secondsFromNow(60), { status: 'completed', answers: SAVED_ANSWERS })
    const expiredAttempt = insertActiveAttempt(secondsFromNow(-SUBMIT_GRACE_SECONDS - 1), { answers: SAVED_ANSWERS })

    expect(await saveNewAnswer(completedAttempt)).toBe(false)
    expect(await saveNewAnswer(expiredAttempt)).toBe(false)
    expect(getFakeAttempts().map((attempt) => attempt.answers)).toEqual([SAVED_ANSWERS, SAVED_ANSWERS])
  })
})
