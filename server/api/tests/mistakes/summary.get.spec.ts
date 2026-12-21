import { beforeEach, describe, expect, it } from 'vitest'
import { mistakesSummarySchema } from '#shared/contract/tests'
import { FAKE_EVENT, minutesAgo, resetHandlerSpec, signOut, USER_ID } from '~~/tests/unit/server/handler-harness'
import { buildFakeQuestions, insertFakeAttempt, insertFakeCompletedAttempt } from '~~/tests/unit/server/fake-models'

const { default: getMistakesSummaryHandler } = await import('./summary.get')

const QUESTIONS = buildFakeQuestions(3)

describe('GET /api/tests/mistakes/summary', () => {
  beforeEach(() => {
    resetHandlerSpec(QUESTIONS)
  })

  it('rejects unauthenticated requests with 401', async () => {
    signOut()
    await expect(getMistakesSummaryHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('counts the current mistakes in the contract shape', async () => {
    insertFakeCompletedAttempt(USER_ID, minutesAgo(10), [
      { question: QUESTIONS[0]!, isCorrect: false },
      { question: QUESTIONS[1]!, isCorrect: true },
      { question: QUESTIONS[2]!, isCorrect: null },
    ])

    const summary = await getMistakesSummaryHandler(FAKE_EVENT)

    expect(mistakesSummarySchema.strict().parse(summary)).toEqual({ count: 2 })
  })

  it('grades an expired attempt before counting', async () => {
    insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: [QUESTIONS[0]!._id],
      startedAt: minutesAgo(20),
      expiresAt: minutesAgo(10),
      answers: [],
    })

    expect(await getMistakesSummaryHandler(FAKE_EVENT)).toEqual({ count: 1 })
  })
})
