import type { TestAttemptSession } from '#shared/contract/tests'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { ownerFilter, type AttemptOwner } from '~~/server/utils/attempt-owner'
import { isDuplicateKeyError } from '~~/server/utils/db-errors'
import {
  QUIZ_QUESTION_COUNT,
  addSeconds,
  getQuizDurationSeconds,
  loadIssuedQuestions,
  toActiveAttempt,
  toTestAttemptSession,
  type QuestionRecord,
} from '~~/server/utils/test-attempts'
import { Question } from '~~/server/models/Question'
import { TestAttempt, type TestAttemptRecord } from '~~/server/models/TestAttempt'

const findActiveAttempt = (owner: AttemptOwner): Promise<TestAttemptRecord | null> =>
  TestAttempt.findOne({ ...ownerFilter(owner), status: 'in_progress' }).lean<TestAttemptRecord>()

const hasCompletedAttempt = async (owner: AttemptOwner): Promise<boolean> =>
  (await TestAttempt.exists({ ...ownerFilter(owner), status: { $ne: 'in_progress' } })) !== null

// `message`, not only `statusMessage`: the quiz page shows it next to the registration prompt
const guestLimitReached = (): Error =>
  createError({
    statusCode: 403,
    statusMessage: 'Guest attempt limit reached',
    message: 'Зареєструйтесь, щоб продовжити',
  })

export default defineAttemptHandler(async (event, { owner, now }): Promise<TestAttemptSession> => {
  const resumeAttempt = async (activeAttemptRecord: TestAttemptRecord): Promise<TestAttemptSession> => {
    const activeAttempt = toActiveAttempt(activeAttemptRecord)
    const questions = await loadIssuedQuestions(activeAttempt.questionIds)
    setResponseStatus(event, 200)
    return toTestAttemptSession(activeAttempt, questions, now)
  }

  // Anything still in progress after finalization is unexpired: a reload resumes it with its answers
  const activeAttemptRecord = await findActiveAttempt(owner)
  if (activeAttemptRecord) return resumeAttempt(activeAttemptRecord)

  // A guest gets one quiz: after it, registering is the way to take more
  if (owner.kind === 'guest' && (await hasCompletedAttempt(owner))) throw guestLimitReached()

  const sampledQuestions = await Question.aggregate<QuestionRecord>([{ $sample: { size: QUIZ_QUESTION_COUNT } }])

  if (sampledQuestions.length === 0) {
    throw createError({ statusCode: 503, statusMessage: 'No questions available' })
  }

  try {
    const createdAttempt = await TestAttempt.create({
      ...ownerFilter(owner),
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
    const racedAttemptRecord = await findActiveAttempt(owner)
    if (!racedAttemptRecord) throw error
    return resumeAttempt(racedAttemptRecord)
  }
}, { allowGuest: true })
