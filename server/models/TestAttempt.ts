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

interface TestAttemptBase {
  // Exactly one of userId / guestId is set: a guest's attempt gets userId (and loses guestId) when claimed
  userId?: mongoose.Types.ObjectId
  guestId?: string
  mode: AttemptMode
  // The issued questions, in display order
  questionIds: Array<mongoose.Types.ObjectId>
  answers: Array<AnswerRecord>
}

/** An attempt being taken, as `.lean()` returns it. */
export interface ActiveTestAttempt extends TestAttemptBase {
  _id: mongoose.Types.ObjectId
  status: 'in_progress'
  startedAt: Date
  expiresAt: Date
}

/** A graded attempt, as `.lean()` returns it. */
export interface CompletedTestAttempt extends TestAttemptBase {
  _id: mongoose.Types.ObjectId
  status: 'completed'
  finishReason: FinishReason
  // Unknown for attempts saved before the server tracked attempt time (`db:backfill-attempts` can't derive them)
  startedAt?: Date
  expiresAt?: Date
  score: number
  totalQuestions: number
  completedAt: Date
  // Set while the result is shared: whoever has it can read the score at /r/<token>
  shareToken?: string
}

export type TestAttemptRecord = ActiveTestAttempt | CompletedTestAttempt

/** The schema's fields in one shape, whatever the status. */
export interface TestAttemptFields extends TestAttemptBase {
  status: AttemptStatus
  startedAt: Date
  expiresAt: Date
  finishReason?: FinishReason
  score?: number
  totalQuestions?: number
  completedAt?: Date
  shareToken?: string
}

export interface TestAttemptDocument extends Document<mongoose.Types.ObjectId>, TestAttemptFields {}

const answerRecordSchema = new Schema<AnswerRecord>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    selectedOptionIndex: { type: Number, default: null, min: 0 },
    isCorrect: { type: Boolean },
  },
  { _id: false },
)

// A function expression, not an arrow: Mongoose passes the document as `this`
const isCompleted = function (this: TestAttemptDocument): boolean {
  return this.status === 'completed'
}

const testAttemptSchema = new Schema<TestAttemptDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    guestId: { type: String },
    status: { type: String, enum: [...ATTEMPT_STATUSES], required: true },
    finishReason: { type: String, enum: [...FINISH_REASONS], required: isCompleted },
    mode: { type: String, enum: [...ATTEMPT_MODES], required: true },
    questionIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Question' }], required: true },
    startedAt: { type: Date, required: true },
    // Set once at creation and never extended: the deadline can't be moved by the client
    expiresAt: { type: Date, required: true },
    answers: { type: [answerRecordSchema], default: [] },
    score: { type: Number, min: 0, required: isCompleted },
    totalQuestions: { type: Number, min: 1, required: isCompleted },
    completedAt: { type: Date, required: isCompleted },
    shareToken: { type: String },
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
// Public lookup by token; partial, because most attempts have none
testAttemptSchema.index(
  { shareToken: 1 },
  {
    name: 'shareToken_unique',
    unique: true,
    partialFilterExpression: { shareToken: { $exists: true } },
  },
)

export const TestAttempt: Model<TestAttemptDocument> =
  mongoose.models.TestAttempt ??
  mongoose.model<TestAttemptDocument>('TestAttempt', testAttemptSchema)
