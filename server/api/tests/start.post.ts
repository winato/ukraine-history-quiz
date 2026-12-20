import type { TestAttemptSession } from '#shared/contract/tests'
import { connectToDatabase } from '~~/server/utils/db'
import { requireSessionUserId } from '~~/server/utils/session'
import {
  QUIZ_QUESTION_COUNT,
  addSeconds,
  finalizeExpiredAttempts,
  getQuizDurationSeconds,
  loadIssuedQuestions,
  toActiveAttempt,
  toTestAttemptSession,
  type QuestionRecord,
} from '~~/server/utils/test-attempts'
import { Question } from '~~/server/models/Question'
import { TestAttempt, type TestAttemptRecord } from '~~/server/models/TestAttempt'
import type mongoose from 'mongoose'

const MONGO_DUPLICATE_KEY_ERROR = 11000

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === MONGO_DUPLICATE_KEY_ERROR

const findActiveAttempt = (userId: mongoose.Types.ObjectId): Promise<TestAttemptRecord | null> =>
  TestAttempt.findOne({ userId, status: 'in_progress' }).lean<TestAttemptRecord>()

export default defineEventHandler(async (event): Promise<TestAttemptSession> => {
  const userId = await requireSessionUserId(event)
  const now = new Date()

  await connectToDatabase()
  await finalizeExpiredAttempts(userId, now)

  const resumeAttempt = async (activeAttemptRecord: TestAttemptRecord): Promise<TestAttemptSession> => {
    const activeAttempt = toActiveAttempt(activeAttemptRecord)
    const questions = await loadIssuedQuestions(activeAttempt.questionIds)
    setResponseStatus(event, 200)
    return toTestAttemptSession(activeAttempt, questions, now)
  }

  // Anything still in progress after finalization is unexpired: a reload resumes it with its answers
  const activeAttemptRecord = await findActiveAttempt(userId)
  if (activeAttemptRecord) return resumeAttempt(activeAttemptRecord)

  const sampledQuestions = await Question.aggregate<QuestionRecord>([{ $sample: { size: QUIZ_QUESTION_COUNT } }])

  if (sampledQuestions.length === 0) {
    throw createError({ statusCode: 503, statusMessage: 'No questions available' })
  }

  try {
    const createdAttempt = await TestAttempt.create({
      userId,
      status: 'in_progress',
      questionIds: sampledQuestions.map((question) => question._id),
      startedAt: now,
      expiresAt: addSeconds(now, getQuizDurationSeconds()),
      answers: [],
    })

    setResponseStatus(event, 201)
    return toTestAttemptSession(
      toActiveAttempt(createdAttempt.toObject<TestAttemptRecord>()),
      sampledQuestions,
      now,
    )
  } catch (error) {
    // A parallel `start` created the active attempt first (partial unique index): return that one
    if (!isDuplicateKeyError(error)) throw error
    const racedAttemptRecord = await findActiveAttempt(userId)
    if (!racedAttemptRecord) throw error
    return resumeAttempt(racedAttemptRecord)
  }
})
