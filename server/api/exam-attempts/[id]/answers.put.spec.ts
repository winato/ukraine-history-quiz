import { beforeEach, describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import type { ExamAnswer } from '#shared/contract/exams'
import { FAKE_EVENT, resetHandlerSpec, secondsFromNow, signOut, USER_ID } from '~~/tests/unit/server/handler-harness'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { getFakeExamAttempts, insertFakeExamAttempt } from '~~/tests/unit/server/fake-models'
import { buildKeyAnswer, findSpecTask } from '~~/tests/unit/server/exam-fixtures'
import type { ExamAttemptRecord } from '~~/server/models/ExamAttempt'

const { default: saveExamAnswerHandler } = await import('./answers.put')

const SINGLE_TASK = findSpecTask('single')
const MATCHING_TASK = findSpecTask('matching')
const ORDERING_TASK = findSpecTask('ordering')
const MULTIPLE_TASK = findSpecTask('multiple')

const insertActiveAttempt = (attempt: Partial<ExamAttemptRecord> = {}): ExamAttemptRecord =>
  insertFakeExamAttempt({ userId: USER_ID, startedAt: secondsFromNow(-600), expiresAt: secondsFromNow(3000), ...attempt })

const saveAnswer = (attempt: ExamAttemptRecord, answer: unknown): ReturnType<typeof saveExamAnswerHandler> => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
  nitroGlobals.readBody.mockResolvedValue(answer)
  return saveExamAnswerHandler(FAKE_EVENT)
}

const storedAnswers = (): Array<unknown> => getFakeExamAttempts()[0]?.answers ?? []

describe('PUT /api/exam-attempts/:id/answers', () => {
  beforeEach(() => {
    resetHandlerSpec()
  })

  it('rejects unauthenticated requests with 401', async () => {
    signOut()
    await expect(saveAnswer(insertActiveAttempt(), buildKeyAnswer(SINGLE_TASK))).rejects.toMatchObject({
      statusCode: 401,
    })
  })

  it.each([
    ['single', buildKeyAnswer(SINGLE_TASK)],
    ['matching', buildKeyAnswer(MATCHING_TASK)],
    ['ordering', buildKeyAnswer(ORDERING_TASK)],
    ['multiple', buildKeyAnswer(MULTIPLE_TASK)],
  ])('saves a %s answer and responds with 204', async (_type, answer) => {
    expect(await saveAnswer(insertActiveAttempt(), answer)).toBeNull()

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 204)
    expect(storedAnswers()).toEqual([answer])
  })

  it('saves a partial answer with null slots', async () => {
    const partialAnswer: ExamAnswer = {
      taskNumber: MATCHING_TASK.number,
      type: 'matching',
      optionIndexes: [1, null, 1, null],
    }
    await saveAnswer(insertActiveAttempt(), partialAnswer)
    expect(storedAnswers()).toEqual([partialAnswer])
  })

  it('keeps one answer per task when it changes', async () => {
    const attempt = insertActiveAttempt()
    const firstAnswer: ExamAnswer = { taskNumber: SINGLE_TASK.number, type: 'single', optionIndex: 0 }
    const orderingAnswer = buildKeyAnswer(ORDERING_TASK)
    const changedAnswer: ExamAnswer = { taskNumber: SINGLE_TASK.number, type: 'single', optionIndex: 3 }

    await saveAnswer(attempt, firstAnswer)
    await saveAnswer(attempt, orderingAnswer)
    await saveAnswer(attempt, changedAnswer)

    expect(storedAnswers()).toEqual([orderingAnswer, changedAnswer])
  })

  it('responds with 400 for an answer whose type does not match the task', async () => {
    const mismatchedAnswer = { taskNumber: MATCHING_TASK.number, type: 'single', optionIndex: 0 }
    await expect(saveAnswer(insertActiveAttempt(), mismatchedAnswer)).rejects.toMatchObject({
      statusCode: 400,
      statusMessage: 'Answer type does not match the task',
    })
    expect(storedAnswers()).toEqual([])
  })

  it.each([
    ['a task number out of range', { taskNumber: 31, type: 'single', optionIndex: 0 }],
    ['a single option out of range', { taskNumber: SINGLE_TASK.number, type: 'single', optionIndex: 4 }],
    ['a matching answer with three slots', { taskNumber: MATCHING_TASK.number, type: 'matching', optionIndexes: [0, 1, 2] }],
    ['a matching option out of range', { taskNumber: MATCHING_TASK.number, type: 'matching', optionIndexes: [0, 1, 2, 5] }],
    ['an ordering event out of range', { taskNumber: ORDERING_TASK.number, type: 'ordering', eventIndexes: [0, 1, 2, 4] }],
    ['four marked options', { taskNumber: MULTIPLE_TASK.number, type: 'multiple', markedOptionIndexes: [0, 1, 2, 3] }],
    ['a repeated marked option', { taskNumber: MULTIPLE_TASK.number, type: 'multiple', markedOptionIndexes: [1, 1] }],
    ['an unknown type', { taskNumber: 1, type: 'essay', text: '…' }],
  ])('responds with 400 for %s', async (_case, invalidAnswer) => {
    await expect(saveAnswer(insertActiveAttempt(), invalidAnswer)).rejects.toMatchObject({ statusCode: 400 })
    expect(storedAnswers()).toEqual([])
  })

  it('responds with 404 for another user\'s attempt', async () => {
    const attempt = insertActiveAttempt({ userId: new mongoose.Types.ObjectId() })
    await expect(saveAnswer(attempt, buildKeyAnswer(SINGLE_TASK))).rejects.toMatchObject({ statusCode: 404 })
    expect(storedAnswers()).toEqual([])
  })

  it('still saves within the grace period after the deadline', async () => {
    await saveAnswer(insertActiveAttempt({ expiresAt: secondsFromNow(-3) }), buildKeyAnswer(SINGLE_TASK))
    expect(storedAnswers()).toHaveLength(1)
  })

  it('responds with 409 after the deadline plus grace and grades the saved answers', async () => {
    const savedAnswer = buildKeyAnswer(ORDERING_TASK)
    const attempt = insertActiveAttempt({ expiresAt: secondsFromNow(-6), answers: [savedAnswer] })

    await expect(saveAnswer(attempt, buildKeyAnswer(SINGLE_TASK))).rejects.toMatchObject({
      statusCode: 409,
      statusMessage: 'Attempt expired',
    })
    expect(getFakeExamAttempts()[0]).toMatchObject({ status: 'completed', finishReason: 'timeout', score: 3 })
  })

  it('responds with 409 for a submitted attempt', async () => {
    const attempt = insertActiveAttempt({ status: 'completed', finishReason: 'submitted' })
    await expect(saveAnswer(attempt, buildKeyAnswer(SINGLE_TASK))).rejects.toMatchObject({
      statusCode: 409,
      statusMessage: 'Attempt already completed',
    })
  })
})
