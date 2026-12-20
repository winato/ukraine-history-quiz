import type mongoose from 'mongoose'
import type { Model } from 'mongoose'
import type { FinishReason } from '#shared/contract/tests'
import { apiError, type ApiErrorOverrides } from '~~/server/utils/api-errors'

/** Absorbs network latency for the client's auto-submit at 0:00. */
export const SUBMIT_GRACE_SECONDS = 5

const MILLISECONDS_PER_SECOND = 1000

/** What the lifecycle needs of a quiz or exam attempt. */
export interface TimedAttempt {
  readonly _id: mongoose.Types.ObjectId
  readonly expiresAt: Date
}

interface CompletionInput {
  readonly finishReason: FinishReason
  readonly now: Date
  /** The grading result to store (answers, score, …); status, finishReason and completedAt are added here. */
  readonly gradedFields: Readonly<Record<string, unknown>>
  /** Lets the caller name its own attempt kind in the 404 when the attempt vanished meanwhile. */
  readonly notFound?: ApiErrorOverrides
}

export const addSeconds = (date: Date, seconds: number): Date =>
  new Date(date.getTime() + seconds * MILLISECONDS_PER_SECOND)

/** An attempt whose `expiresAt` is before this moment is past its deadline plus grace. */
export const getExpiryCutoff = (now: Date): Date => addSeconds(now, -SUBMIT_GRACE_SECONDS)

export const isPastSubmitDeadline = (attempt: Pick<TimedAttempt, 'expiresAt'>, now: Date): boolean =>
  attempt.expiresAt < getExpiryCutoff(now)

/**
 * Inside the grace period the body still counts (it is the client's auto-submit at 0:00, delayed by the
 * network), but the attempt ran out of time, so it is recorded as a timeout.
 */
export const resolveFinishReason = (expiresAt: Date, now: Date): FinishReason =>
  now > expiresAt ? 'timeout' : 'submitted'

/** The owner's in-progress attempts past deadline plus grace: the ones lazy finalization grades. */
export const findExpiredAttempts = async <Doc, AttemptRecord>(
  model: Model<Doc>,
  ownerScope: Readonly<Record<string, unknown>>,
  now: Date,
): Promise<Array<AttemptRecord>> =>
  await model
    .find({ ...ownerScope, status: 'in_progress', expiresAt: { $lt: getExpiryCutoff(now) } })
    .lean<Array<AttemptRecord>>()

/**
 * Completes an in-progress attempt in one conditional update, so concurrent submits grade it once: whoever
 * loses the race gets the stored result instead.
 */
export const completeOnce = async <Doc, AttemptRecord>(
  model: Model<Doc>,
  attempt: TimedAttempt,
  { finishReason, now, gradedFields, notFound }: CompletionInput,
): Promise<AttemptRecord> => {
  // A timed-out attempt ends at its deadline, however late it is finalized
  const completedAt = finishReason === 'timeout' ? attempt.expiresAt : now

  const completedAttempt = await model
    .findOneAndUpdate(
      { _id: attempt._id, status: 'in_progress' },
      { $set: { ...gradedFields, status: 'completed', finishReason, completedAt } },
      { new: true },
    )
    .lean<AttemptRecord>()

  const storedAttempt = completedAttempt ?? (await model.findById(attempt._id).lean<AttemptRecord>())
  if (!storedAttempt) throw apiError('ATTEMPT_NOT_FOUND', notFound)

  return storedAttempt
}
