import mongoose, { type Document, type Model, Schema } from 'mongoose'
// Relative import: models are also loaded by tsx scripts (seed, e2e setup) that don't know Nuxt aliases
import { ATTEMPT_MODES, FINISH_REASONS, type AttemptMode, type FinishReason } from '../../shared/contract/tests'

export type { AttemptMode, FinishReason }

export const ATTEMPT_STATUSES = ['in_progress', 'completed'] as const

export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number]

export interface AnswerRecord {
  questionId: mongoose.Types.ObjectId
  selectedOptionIndex: number | null
  // Only set when the attempt is graded
  isCorrect?: boolean
}

/**
 * A stored attempt as `.lean()` returns it. Fields added with server-side attempts are optional because
 * attempts saved before them (legacy, always completed) don't have them.
 */
export interface TestAttemptRecord {
  _id: mongoose.Types.ObjectId
  // Exactly one of userId / guestId is set: a guest's attempt gets userId (and loses guestId) when claimed
  userId?: mongoose.Types.ObjectId
  guestId?: string
  status?: AttemptStatus
  finishReason?: FinishReason
  // Absent on attempts saved before modes existed: those are `random`
  mode?: AttemptMode
  questionIds?: Array<mongoose.Types.ObjectId>
  startedAt?: Date
  expiresAt?: Date
  answers: Array<AnswerRecord>
  score?: number
  totalQuestions?: number
  completedAt?: Date
}

export interface TestAttemptDocument extends Document<mongoose.Types.ObjectId>, Omit<TestAttemptRecord, '_id'> {}

const answerRecordSchema = new Schema<AnswerRecord>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    selectedOptionIndex: { type: Number, default: null, min: 0 },
    isCorrect: { type: Boolean },
  },
  { _id: false },
)

const testAttemptSchema = new Schema<TestAttemptDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    guestId: { type: String },
    status: { type: String, enum: [...ATTEMPT_STATUSES], required: true },
    finishReason: { type: String, enum: [...FINISH_REASONS] },
    mode: { type: String, enum: [...ATTEMPT_MODES] },
    questionIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Question' }], required: true },
    startedAt: { type: Date, required: true },
    // Set once at creation and never extended: the deadline can't be moved by the client
    expiresAt: { type: Date, required: true },
    answers: { type: [answerRecordSchema], default: [] },
    score: { type: Number, min: 0 },
    totalQuestions: { type: Number, min: 1 },
    completedAt: { type: Date },
  },
  {
    timestamps: false,
  },
)

const GUEST_ATTEMPT_TTL_SECONDS = 7 * 24 * 60 * 60

// A function expression, not an arrow: Mongoose passes the document as `this`
testAttemptSchema.pre('validate', function (this: TestAttemptDocument) {
  const hasUser = this.userId !== undefined && this.userId !== null
  const hasGuest = this.guestId !== undefined && this.guestId !== null
  if (hasUser === hasGuest) this.invalidate('userId', 'An attempt needs exactly one of userId and guestId')
})

// `_id` matches the history sort, which breaks ties between equal `completedAt` with it
testAttemptSchema.index({ userId: 1, status: 1, completedAt: -1, _id: -1 })
// At most one active attempt per user, even when two `start` requests race. `$exists` keeps guest attempts
// (no userId) out of it, or they would all collide on a missing key
testAttemptSchema.index(
  { userId: 1 },
  {
    name: 'userId_active_attempt_unique',
    unique: true,
    partialFilterExpression: { status: 'in_progress', userId: { $exists: true } },
  },
)
// The same for guests
testAttemptSchema.index(
  { guestId: 1 },
  {
    name: 'guestId_active_attempt_unique',
    unique: true,
    partialFilterExpression: { status: 'in_progress', guestId: { $exists: true } },
  },
)
// Guest lookups: owner filter, "already completed one" check, claiming
testAttemptSchema.index(
  { guestId: 1, status: 1 },
  { name: 'guestId_status', partialFilterExpression: { guestId: { $exists: true } } },
)
// Unclaimed guest attempts are removed a week after they started; claiming unsets guestId, so the TTL
// index stops matching a claimed attempt
testAttemptSchema.index(
  { startedAt: 1 },
  {
    name: 'guest_attempts_ttl',
    expireAfterSeconds: GUEST_ATTEMPT_TTL_SECONDS,
    partialFilterExpression: { guestId: { $exists: true } },
  },
)

export const TestAttempt: Model<TestAttemptDocument> =
  mongoose.models.TestAttempt ??
  mongoose.model<TestAttemptDocument>('TestAttempt', testAttemptSchema)
