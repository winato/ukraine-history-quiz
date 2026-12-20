import { z } from 'zod'
import { objectIdSchema } from './common'

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const

export const difficultySchema = z.enum(DIFFICULTIES).meta({ id: 'QuestionDifficulty' })

export const questionResponseSchema = z
  .object({
    id: objectIdSchema,
    text: z.string(),
    // Options never include `isCorrect`: the client must not see the answer
    options: z.array(z.object({ text: z.string() })),
    category: z.string(),
    difficulty: difficultySchema,
  })
  .meta({ id: 'QuestionResponse' })

export const questionListResponseSchema = z.array(questionResponseSchema)

export type QuestionDifficulty = z.infer<typeof difficultySchema>
export type QuestionResponse = z.infer<typeof questionResponseSchema>
