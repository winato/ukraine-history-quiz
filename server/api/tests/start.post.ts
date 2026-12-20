import {
  startTestAttemptPayloadSchema,
  type AttemptMode,
  type TestAttemptSession,
} from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { addSeconds } from '~~/server/utils/attempt-lifecycle'
import { ownerFilter, type AttemptOwner } from '~~/server/utils/attempt-owner'
import { parseRequestBody } from '~~/server/utils/contract'
import { isDuplicateKeyError } from '~~/server/utils/db-errors'
import { findMistakeQuestionIds } from '~~/server/utils/mistakes'
import {
  QUIZ_QUESTION_COUNT,
  completeAttemptFromSaved,
  finalizeExpiredAttempts,
  getAttemptDurationSeconds,
  loadIssuedQuestions,
  toActiveAttempt,
} from '~~/server/utils/quiz-attempts'
import type { QuestionRecord } from '~~/server/utils/quiz-grading'
import { toTestAttemptSession } from '~~/server/utils/quiz-mappers'
import { Question } from '~~/server/models/Question'
import { TestAttempt, type TestAttemptRecord } from '~~/server/models/TestAttempt'

const findActiveAttempt = (owner: AttemptOwner): Promise<TestAttemptRecord | null> =>
  TestAttempt.findOne({ ...ownerFilter(owner), status: 'in_progress' }).lean<TestAttemptRecord>()

const hasCompletedAttempt = async (owner: AttemptOwner): Promise<boolean> =>
  (await TestAttempt.exists({ ...ownerFilter(owner), status: { $ne: 'in_progress' } })) !== null

const sampleRandomQuestions = (): Promise<Array<QuestionRecord>> =>
  Question.aggregate<QuestionRecord>([{ $sample: { size: QUIZ_QUESTION_COUNT } }])

// A guest has no mistakes: either no completed attempt (409 here) or one, which the guest limit rejects first
const sampleMistakeQuestions = async (owner: AttemptOwner): Promise<Array<QuestionRecord>> => {
  const mistakeQuestionIds = owner.kind === 'user' ? await findMistakeQuestionIds(owner.userId) : []
  if (mistakeQuestionIds.length === 0) throw apiError('NO_MISTAKES')

  return Question.aggregate<QuestionRecord>([
    { $match: { _id: { $in: mistakeQuestionIds } } },
    { $sample: { size: QUIZ_QUESTION_COUNT } },
  ])
}

const sampleQuestions = (mode: AttemptMode, owner: AttemptOwner): Promise<Array<QuestionRecord>> =>
  mode === 'mistakes' ? sampleMistakeQuestions(owner) : sampleRandomQuestions()

export default defineAttemptHandler(async (event, { owner, now }): Promise<TestAttemptSession> => {
  // The client may send no body at all; that's a random attempt, or the active one resumed
  const { mode: requestedMode, finishActiveAttempt: shouldFinishActive = false } =
    (await parseRequestBody(event, startTestAttemptPayloadSchema.optional())) ?? {}
  const mode = requestedMode ?? 'random'

  const resumeAttempt = async (activeAttemptRecord: TestAttemptRecord): Promise<TestAttemptSession> => {
    const activeAttempt = toActiveAttempt(activeAttemptRecord)
    const questions = await loadIssuedQuestions(activeAttempt.questionIds)
    setResponseStatus(event, 200)
    return toTestAttemptSession(activeAttempt, questions, now)
  }

  // Anything still in progress after finalization is unexpired: a reload resumes it with its answers
  const activeAttemptRecord = await findActiveAttempt(owner)
  if (activeAttemptRecord) {
    const isRequestedMode = requestedMode === undefined || (activeAttemptRecord.mode ?? 'random') === requestedMode
    if (isRequestedMode) return resumeAttempt(activeAttemptRecord)
    // Silently resuming would hand the user a different kind of test than the one they picked
    if (!shouldFinishActive) throw apiError('ACTIVE_ATTEMPT_CONFLICT')
    // The user chose to end it: graded like a submit, with unanswered questions counted incorrect
    await completeAttemptFromSaved(toActiveAttempt(activeAttemptRecord), 'submitted', now)
  }

  // A guest gets one quiz: after it, registering is the way to take more
  if (owner.kind === 'guest' && (await hasCompletedAttempt(owner))) throw apiError('GUEST_LIMIT_REACHED')

  const sampledQuestions = await sampleQuestions(mode, owner)

  if (sampledQuestions.length === 0) throw apiError('NO_QUESTIONS')

  try {
    const createdAttempt = await TestAttempt.create({
      ...ownerFilter(owner),
      status: 'in_progress',
      mode,
      questionIds: sampledQuestions.map((question) => question._id),
      startedAt: now,
      expiresAt: addSeconds(now, getAttemptDurationSeconds(sampledQuestions.length)),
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
}, { finalize: finalizeExpiredAttempts, allowGuest: true })
