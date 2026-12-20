import type mongoose from 'mongoose'
import {
  examSlugParamsSchema,
  startExamAttemptPayloadSchema,
  type ExamAttemptSession,
} from '#shared/contract/exams'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import { isDuplicateKeyError } from '~~/server/utils/db-errors'
import { defineExamAttemptHandler } from '~~/server/utils/exam-attempt-handler'
import {
  completeExamAttemptFromSaved,
  findExamVariant,
  getExamDurationSeconds,
  toExamAttemptSession,
} from '~~/server/utils/exam-attempts'
import { addSeconds } from '~~/server/utils/test-attempts'
import { ExamAttempt, type ExamAttemptRecord } from '~~/server/models/ExamAttempt'

const findActiveExamAttempt = (userId: mongoose.Types.ObjectId): Promise<ExamAttemptRecord | null> =>
  ExamAttempt.findOne({ userId, status: 'in_progress' }).lean<ExamAttemptRecord>()

const activeAttemptOnOtherVariant = (): Error =>
  createError({ statusCode: 409, statusMessage: 'Another exam attempt in progress', message: 'Є незавершений тест' })

export default defineExamAttemptHandler(async (event, { userId, now }): Promise<ExamAttemptSession> => {
  const { slug } = parseRouterParams(event, examSlugParamsSchema, 'Invalid exam slug')
  const variant = findExamVariant(slug)
  // The client may send no body at all
  const { finishActiveAttempt: shouldFinishActive = false } =
    (await parseRequestBody(event, startExamAttemptPayloadSchema.optional())) ?? {}

  const resumeAttempt = (activeAttempt: ExamAttemptRecord): ExamAttemptSession => {
    // Silently resuming would hand the user a different variant than the one they picked
    if (activeAttempt.variantSlug !== slug) throw activeAttemptOnOtherVariant()
    setResponseStatus(event, 200)
    return toExamAttemptSession(activeAttempt, variant, now)
  }

  // Anything still in progress after finalization is unexpired: a reload resumes it with its answers
  const activeAttempt = await findActiveExamAttempt(userId)
  if (activeAttempt) {
    if (activeAttempt.variantSlug === slug || !shouldFinishActive) return resumeAttempt(activeAttempt)
    // The user chose to end it: graded like a submit, unanswered tasks score 0
    await completeExamAttemptFromSaved(activeAttempt, 'submitted', now)
  }

  try {
    const createdAttempt = await ExamAttempt.create({
      userId,
      variantSlug: slug,
      status: 'in_progress',
      startedAt: now,
      expiresAt: addSeconds(now, getExamDurationSeconds()),
      answers: [],
    })

    setResponseStatus(event, 201)
    return toExamAttemptSession(createdAttempt.toObject<ExamAttemptRecord>(), variant, now)
  } catch (error) {
    // A parallel `start` created the active attempt first (partial unique index): resume that one
    if (!isDuplicateKeyError(error)) throw error
    const racedAttempt = await findActiveExamAttempt(userId)
    if (!racedAttempt) throw error
    return resumeAttempt(racedAttempt)
  }
})
