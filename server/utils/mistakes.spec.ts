import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import {
  buildFakeQuestions,
  insertFakeAttempt,
  insertFakeCompletedAttempt,
  resetFakeModels,
} from '~~/tests/unit/server/fake-models'

vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))
vi.mock('~~/server/models/Question', async () => ({
  Question: (await import('~~/tests/unit/server/fake-models')).fakeQuestionModel,
}))

const { findMistakeQuestionIds } = await import('./mistakes')

const USER_ID = new mongoose.Types.ObjectId()
const QUESTIONS = buildFakeQuestions(3)
const [FIRST_QUESTION, SECOND_QUESTION, THIRD_QUESTION] = QUESTIONS as [
  (typeof QUESTIONS)[number],
  (typeof QUESTIONS)[number],
  (typeof QUESTIONS)[number],
]
const EARLIER = new Date('2026-03-01T10:00:00.000Z')
const LATER = new Date('2026-03-02T10:00:00.000Z')

const findMistakeIds = async (): Promise<Array<string>> =>
  (await findMistakeQuestionIds(USER_ID)).map(String).toSorted()

const idsOf = (...questions: ReadonlyArray<(typeof QUESTIONS)[number]>): Array<string> =>
  questions.map((question) => question._id.toString()).toSorted()

describe('findMistakeQuestionIds', () => {
  beforeEach(() => {
    resetFakeModels(QUESTIONS)
  })

  it('is empty without attempts', async () => {
    expect(await findMistakeIds()).toEqual([])
  })

  it('counts a wrong answer and an unanswered question, not a correct one', async () => {
    insertFakeCompletedAttempt(USER_ID, EARLIER, [
      { question: FIRST_QUESTION, isCorrect: false },
      { question: SECOND_QUESTION, isCorrect: null },
      { question: THIRD_QUESTION, isCorrect: true },
    ])
    expect(await findMistakeIds()).toEqual(idsOf(FIRST_QUESTION, SECOND_QUESTION))
  })

  it('drops a mistake answered correctly later', async () => {
    insertFakeCompletedAttempt(USER_ID, LATER, [{ question: FIRST_QUESTION, isCorrect: true }])
    insertFakeCompletedAttempt(USER_ID, EARLIER, [{ question: FIRST_QUESTION, isCorrect: false }])
    expect(await findMistakeIds()).toEqual([])
  })

  it('counts a question answered correctly first and wrong later', async () => {
    insertFakeCompletedAttempt(USER_ID, EARLIER, [{ question: FIRST_QUESTION, isCorrect: true }])
    insertFakeCompletedAttempt(USER_ID, LATER, [{ question: FIRST_QUESTION, isCorrect: false }])
    expect(await findMistakeIds()).toEqual(idsOf(FIRST_QUESTION))
  })

  it('counts legacy attempts, which have no status', async () => {
    insertFakeAttempt({
      userId: USER_ID,
      completedAt: EARLIER,
      score: 0,
      totalQuestions: 1,
      answers: [{ questionId: FIRST_QUESTION._id, selectedOptionIndex: 1, isCorrect: false }],
    })
    expect(await findMistakeIds()).toEqual(idsOf(FIRST_QUESTION))
  })

  it('ignores in-progress attempts', async () => {
    insertFakeCompletedAttempt(USER_ID, EARLIER, [{ question: FIRST_QUESTION, isCorrect: false }])
    insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: [FIRST_QUESTION._id, SECOND_QUESTION._id],
      startedAt: LATER,
      expiresAt: LATER,
      answers: [
        { questionId: FIRST_QUESTION._id, selectedOptionIndex: 0 },
        { questionId: SECOND_QUESTION._id, selectedOptionIndex: 0 },
      ],
    })
    expect(await findMistakeIds()).toEqual(idsOf(FIRST_QUESTION))
  })

  it("ignores other users' attempts", async () => {
    insertFakeCompletedAttempt(new mongoose.Types.ObjectId(), EARLIER, [{ question: FIRST_QUESTION, isCorrect: false }])
    expect(await findMistakeIds()).toEqual([])
  })

  it('skips questions deleted from the database', async () => {
    resetFakeModels([SECOND_QUESTION, THIRD_QUESTION])
    insertFakeCompletedAttempt(USER_ID, EARLIER, [
      { question: FIRST_QUESTION, isCorrect: false },
      { question: SECOND_QUESTION, isCorrect: false },
    ])
    expect(await findMistakeIds()).toEqual(idsOf(SECOND_QUESTION))
  })
})
