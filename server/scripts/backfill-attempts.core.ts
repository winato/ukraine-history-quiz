import type mongoose from 'mongoose'
// Relative import: tsx doesn't resolve Nuxt aliases
import { TestAttempt } from '../models/TestAttempt'

export interface BackfillOptions {
  /** `false` only counts: nothing is written. */
  readonly shouldApply: boolean
}

export interface BackfillReport {
  /** Attempts missing each field, before the update. */
  readonly missingCounts: Readonly<Record<'status' | 'mode' | 'finishReason' | 'questionIds', number>>
  readonly fixableCount: number
  readonly updatedCount: number
  /** Attempts without data that can't be derived (e.g. a completed one without a score): left as they are. */
  readonly unfixableIds: ReadonlyArray<string>
}

// `null` matches a missing field too. Attempts saved before `status` existed were always completed
const NOT_ACTIVE = { status: { $ne: 'in_progress' } }

const MISSING_FILTERS = {
  status: { status: null },
  mode: { mode: null },
  // An active attempt has no finish reason yet
  finishReason: { ...NOT_ACTIVE, finishReason: null },
  questionIds: { questionIds: null },
} as const

const UNFIXABLE_FILTER = {
  $or: [
    { ...NOT_ACTIVE, $or: [{ score: null }, { totalQuestions: null }, { completedAt: null }] },
    { status: 'in_progress', $or: [{ questionIds: null }, { startedAt: null }, { expiresAt: null }] },
  ],
}

const FIXABLE_FILTER = { $or: Object.values(MISSING_FILTERS), $nor: [UNFIXABLE_FILTER] }

// `$ifNull` keeps every value that is already there, so running it again changes nothing
const BACKFILL_PIPELINE = [
  {
    $set: {
      status: { $ifNull: ['$status', 'completed'] },
      mode: { $ifNull: ['$mode', 'random'] },
      questionIds: { $ifNull: ['$questionIds', '$answers.questionId'] },
    },
  },
  {
    $set: {
      finishReason: {
        $cond: [{ $eq: ['$status', 'completed'] }, { $ifNull: ['$finishReason', 'submitted'] }, '$finishReason'],
      },
    },
  },
]

/**
 * Fills the fields that attempts saved by older versions lack with what the code used to assume for them:
 * completed, submitted, random mode, questions in the order of the answers. `startedAt` stays missing: the real
 * start is unknown. Needs an open Mongoose connection.
 */
export const backfillLegacyAttempts = async ({ shouldApply }: BackfillOptions): Promise<BackfillReport> => {
  // The driver's collection: the model's types and casting describe documents that are already complete
  const { collection } = TestAttempt

  const [status, mode, finishReason, questionIds, fixableCount, unfixableAttempts] = await Promise.all([
    collection.countDocuments(MISSING_FILTERS.status),
    collection.countDocuments(MISSING_FILTERS.mode),
    collection.countDocuments(MISSING_FILTERS.finishReason),
    collection.countDocuments(MISSING_FILTERS.questionIds),
    collection.countDocuments(FIXABLE_FILTER),
    collection.find<{ _id: mongoose.Types.ObjectId }>(UNFIXABLE_FILTER, { projection: { _id: 1 } }).toArray(),
  ])

  const updatedCount = shouldApply ? (await collection.updateMany(FIXABLE_FILTER, BACKFILL_PIPELINE)).modifiedCount : 0

  return {
    missingCounts: { status, mode, finishReason, questionIds },
    fixableCount,
    updatedCount,
    unfixableIds: unfixableAttempts.map((attempt) => attempt._id.toString()),
  }
}
