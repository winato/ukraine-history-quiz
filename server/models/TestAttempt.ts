import mongoose, { type Document, type Model, Schema } from 'mongoose'

export interface AnswerRecord {
  questionId: mongoose.Types.ObjectId
  selectedOptionIndex: number
  isCorrect: boolean
}

export interface TestAttemptDocument extends Document {
  userId: mongoose.Types.ObjectId
  score: number
  totalQuestions: number
  answers: Array<AnswerRecord>
  completedAt: Date
}

const answerRecordSchema = new Schema<AnswerRecord>(
  {
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    selectedOptionIndex: { type: Number, required: true, min: 0 },
    isCorrect: { type: Boolean, required: true },
  },
  { _id: false },
)

const testAttemptSchema = new Schema<TestAttemptDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    score: { type: Number, required: true, min: 0 },
    totalQuestions: { type: Number, required: true, min: 1 },
    answers: { type: [answerRecordSchema], required: true },
    completedAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: false,
  },
)

export const TestAttempt: Model<TestAttemptDocument> =
  mongoose.models.TestAttempt ??
  mongoose.model<TestAttemptDocument>('TestAttempt', testAttemptSchema)
