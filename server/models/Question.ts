import mongoose, { type Document, type Model, Schema } from 'mongoose'
// Relative import: models are also loaded by tsx scripts (seed, e2e setup) that don't know Nuxt aliases
import { DIFFICULTIES, type QuestionDifficulty } from '../../shared/contract/questions'

export type { QuestionDifficulty }

export interface QuestionOption {
  text: string
  isCorrect: boolean
}

export interface QuestionDocument extends Document {
  text: string
  options: Array<QuestionOption>
  category: string
  difficulty: QuestionDifficulty
  createdAt: Date
}

const questionOptionSchema = new Schema<QuestionOption>(
  {
    text: { type: String, required: true },
    isCorrect: { type: Boolean, required: true },
  },
  { _id: false },
)

const questionSchema = new Schema<QuestionDocument>(
  {
    text: { type: String, required: true },
    options: {
      type: [questionOptionSchema],
      required: true,
      validate: {
        validator: (opts: Array<QuestionOption>) =>
          opts.length >= 2 && opts.filter((opt) => opt.isCorrect).length === 1,
        message: 'Question must have at least 2 options with exactly 1 correct answer',
      },
    },
    category: { type: String, required: true, trim: true },
    difficulty: {
      type: String,
      enum: [...DIFFICULTIES],
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
)

export const Question: Model<QuestionDocument> =
  mongoose.models.Question ?? mongoose.model<QuestionDocument>('Question', questionSchema)
