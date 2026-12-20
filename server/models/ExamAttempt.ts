import mongoose, { type Document, type Model, Schema } from 'mongoose'
// Relative imports: models are also loaded by tsx scripts (seed, e2e setup) that don't know Nuxt aliases
import { EXAM_TASK_TYPES, type ExamTaskType } from '../../shared/contract/exams'
import { FINISH_REASONS, type FinishReason } from '../../shared/contract/tests'
import { ATTEMPT_STATUSES, type AttemptStatus } from './TestAttempt'

/**
 * One task's answer, in the shape of the contract's `ExamAnswer`: only the field of its `type` is set.
 * On a graded attempt every task has a record, a blank one without the answer field.
 */
export interface ExamAnswerRecord {
  taskNumber: number
  type: ExamTaskType
  optionIndex?: number | null
  optionIndexes?: Array<number | null>
  eventIndexes?: Array<number | null>
  markedOptionIndexes?: Array<number>
  // Stored at grading time, so a later fix of a key or a text doesn't change past results
  points?: number
}

/** A stored exam attempt as `.lean()` returns it. */
export interface ExamAttemptRecord {
  _id: mongoose.Types.ObjectId
  userId: mongoose.Types.ObjectId
  // Variants live in code (`server/data/exams`), not in the database
  variantSlug: string
  status: AttemptStatus
  finishReason?: FinishReason
  startedAt: Date
  expiresAt: Date
  answers: Array<ExamAnswerRecord>
  score?: number
  maxScore?: number
  completedAt?: Date
}

export interface ExamAttemptDocument extends Document<mongoose.Types.ObjectId>, Omit<ExamAttemptRecord, '_id'> {}

// `default: undefined`: Mongoose would otherwise give every answer empty arrays for the fields of other types
const answerSlotsField = { type: [{ type: Number, min: 0 }], default: undefined }

const examAnswerRecordSchema = new Schema<ExamAnswerRecord>(
  {
    taskNumber: { type: Number, required: true, min: 1 },
    type: { type: String, enum: [...EXAM_TASK_TYPES], required: true },
    optionIndex: { type: Number, min: 0 },
    optionIndexes: answerSlotsField,
    eventIndexes: answerSlotsField,
    markedOptionIndexes: answerSlotsField,
    points: { type: Number, min: 0 },
  },
  { _id: false },
)

const examAttemptSchema = new Schema<ExamAttemptDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    variantSlug: { type: String, required: true },
    status: { type: String, enum: [...ATTEMPT_STATUSES], required: true },
    finishReason: { type: String, enum: [...FINISH_REASONS] },
    startedAt: { type: Date, required: true },
    // Set once at creation and never extended: the deadline can't be moved by the client
    expiresAt: { type: Date, required: true },
    answers: { type: [examAnswerRecordSchema], default: [] },
    score: { type: Number, min: 0 },
    maxScore: { type: Number, min: 1 },
    completedAt: { type: Date },
  },
  { timestamps: false },
)

// History and best scores; `_id` matches the history sort, which breaks ties between equal `completedAt` with it
examAttemptSchema.index({ userId: 1, status: 1, completedAt: -1, _id: -1 })
// At most one active exam attempt per user, even when two `start` requests race
examAttemptSchema.index(
  { userId: 1 },
  { name: 'userId_active_exam_attempt_unique', unique: true, partialFilterExpression: { status: 'in_progress' } },
)

export const ExamAttempt: Model<ExamAttemptDocument> =
  mongoose.models.ExamAttempt ?? mongoose.model<ExamAttemptDocument>('ExamAttempt', examAttemptSchema)
