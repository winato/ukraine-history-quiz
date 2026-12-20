import { z } from 'zod'
import { isoDateTimeSchema, objectIdSchema } from './common'

export const testAttemptIdParamsSchema = z.object({
  id: objectIdSchema.meta({ param: { description: 'Test attempt ID' } }),
})

export const testAttemptSummarySchema = z
  .object({
    id: objectIdSchema,
    score: z.number().int().min(0),
    totalQuestions: z.number().int().min(1),
    percentage: z.number().int().min(0).max(100),
    completedAt: isoDateTimeSchema,
  })
  .meta({ id: 'TestAttemptSummary' })

export const testAttemptListResponseSchema = z.array(testAttemptSummarySchema)

export const answerDetailSchema = z
  .object({
    questionText: z.string(),
    options: z.array(z.object({ text: z.string() })),
    selectedOptionIndex: z.number().int().min(0),
    correctOptionIndex: z.number().int().min(0),
    isCorrect: z.boolean(),
  })
  .meta({ id: 'AnswerDetail' })

export const testAttemptDetailSchema = testAttemptSummarySchema
  .extend({ answers: z.array(answerDetailSchema) })
  .meta({ id: 'TestAttemptDetail' })

export const submitAnswerSchema = z
  .object({
    questionId: objectIdSchema,
    selectedOptionIndex: z.number().int().min(0),
  })
  .meta({ id: 'SubmitAnswer' })

export const submitTestPayloadSchema = z
  .object({ answers: z.array(submitAnswerSchema).min(1) })
  .meta({ id: 'SubmitTestPayload' })

export const submitTestResultSchema = testAttemptSummarySchema
  .omit({ completedAt: true })
  .meta({ id: 'SubmitTestResult' })

export type TestAttemptSummary = z.infer<typeof testAttemptSummarySchema>
export type AnswerDetail = z.infer<typeof answerDetailSchema>
export type TestAttemptDetail = z.infer<typeof testAttemptDetailSchema>
export type SubmitAnswer = z.infer<typeof submitAnswerSchema>
export type SubmitTestPayload = z.infer<typeof submitTestPayloadSchema>
export type SubmitTestResult = z.infer<typeof submitTestResultSchema>
