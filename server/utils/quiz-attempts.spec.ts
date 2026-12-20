import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import '~~/tests/unit/server/nitro-globals'
import {
  buildFakeQuestions,
  getFakeAttempts,
  insertFakeAttempt,
  resetFakeModels,
} from '~~/tests/unit/server/fake-models'
import type { TestAttemptRecord } from '~~/server/models/TestAttempt'

vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))
vi.mock('~~/server/models/Question', async () => ({
  Question: (await import('~~/tests/unit/server/fake-models')).fakeQuestionModel,
}))

const { finalizeExpiredAttempts } = await import('./quiz-attempts')

const NOW = new Date('2026-03-01T10:00:00.000Z')
const USER_ID = new mongoose.Types.ObjectId()
const USER_OWNER = { kind: 'user', userId: USER_ID } as const
const QUESTIONS = buildFakeQuestions(4)

const secondsFromNow = (seconds: number): Date => new Date(NOW.getTime() + seconds * 1000)

const insertActiveAttempt = (attempt: Partial<TestAttemptRecord>): TestAttemptRecord =>
  insertFakeAttempt({
    userId: USER_ID,
    status: 'in_progress',
    questionIds: QUESTIONS.map((question) => question._id),
    startedAt: secondsFromNow(-600),
    ...attempt,
  })

describe('finalizeExpiredAttempts', () => {
  beforeEach(() => {
    resetFakeModels(QUESTIONS)
  })

  it('grades an attempt past deadline plus grace from its saved answers, unanswered as incorrect', async () => {
    const expiredAttempt = insertActiveAttempt({
      expiresAt: secondsFromNow(-6),
      answers: [
        { questionId: QUESTIONS[0]!._id, selectedOptionIndex: 0 },
        { questionId: QUESTIONS[1]!._id, selectedOptionIndex: 2 },
      ],
    })

    await finalizeExpiredAttempts(USER_OWNER, NOW)

    const [finalizedAttempt] = getFakeAttempts()
    expect(finalizedAttempt).toMatchObject({
      status: 'completed',
      finishReason: 'timeout',
      score: 1,
      totalQuestions: 4,
      completedAt: expiredAttempt.expiresAt,
    })
    expect(finalizedAttempt?.answers.map((answer) => answer.selectedOptionIndex)).toEqual([0, 2, null, null])
  })

  it('leaves attempts within the grace period and other users\' attempts alone', async () => {
    insertActiveAttempt({ expiresAt: secondsFromNow(-4) })
    insertActiveAttempt({ userId: new mongoose.Types.ObjectId(), expiresAt: secondsFromNow(-60) })

    await finalizeExpiredAttempts(USER_OWNER, NOW)

    expect(getFakeAttempts().map((attempt) => attempt.status)).toEqual(['in_progress', 'in_progress'])
  })
})
