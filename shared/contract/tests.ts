import { z } from 'zod'
import { isoDateTimeSchema, objectIdSchema } from './common'
import { questionResponseSchema } from './questions'

export const FINISH_REASONS = ['submitted', 'timeout'] as const

export const ATTEMPT_MODES = ['random', 'mistakes'] as const

/** Attempts per page of `GET /api/tests`; the client cannot ask for more. */
export const TEST_HISTORY_PAGE_SIZE = 10

export const testAttemptIdParamsSchema = z.object({
  id: objectIdSchema.meta({ param: { description: 'Test attempt ID' } }),
})

export const finishReasonSchema = z
  .enum(FINISH_REASONS)
  .meta({ id: 'FinishReason', description: '`timeout`: graded from saved answers after the deadline' })

export const attemptModeSchema = z
  .enum(ATTEMPT_MODES)
  .meta({ id: 'AttemptMode', description: '`mistakes`: only questions whose latest answer was incorrect' })

// `null` means the question has no answer; it is graded incorrect
const selectedOptionIndexSchema = z.number().int().min(0).nullable()

export const testAttemptSummarySchema = z
  .object({
    id: objectIdSchema,
    score: z.number().int().min(0),
    totalQuestions: z.number().int().min(1),
    percentage: z.number().int().min(0).max(100),
    finishReason: finishReasonSchema,
    mode: attemptModeSchema,
    // Absent on attempts saved before the server started tracking attempt time
    startedAt: isoDateTimeSchema.optional(),
    completedAt: isoDateTimeSchema,
  })
  .meta({ id: 'TestAttemptSummary' })

export const testAttemptListQuerySchema = z.object({
  cursor: z
    .string()
    .min(1)
    .optional()
    .meta({ param: { description: '`nextCursor` of the previous page; omit for the first page' } }),
})

// Cursor, not page number: deleting or adding attempts while scrolling must not shift or repeat items
export const testAttemptListResponseSchema = z
  .object({
    items: z.array(testAttemptSummarySchema).max(TEST_HISTORY_PAGE_SIZE),
    nextCursor: z.string().nullable().meta({ description: '`null` on the last page' }),
  })
  .meta({ id: 'TestAttemptPage' })

export const answerDetailSchema = z
  .object({
    questionText: z.string(),
    options: z.array(z.object({ text: z.string() })),
    selectedOptionIndex: selectedOptionIndexSchema,
    correctOptionIndex: z.number().int().min(0),
    isCorrect: z.boolean(),
  })
  .meta({ id: 'AnswerDetail' })

export const testAttemptDetailSchema = testAttemptSummarySchema
  .extend({
    answers: z.array(answerDetailSchema),
    shareToken: z.string().nullable().meta({ description: 'Token of the public link; `null` while not shared' }),
  })
  .meta({ id: 'TestAttemptDetail' })

export const shareLinkSchema = z
  .object({ token: z.string().meta({ description: 'Token of the public page `/r/{token}`' }) })
  .meta({ id: 'ShareLink' })

export const sharedResultParamsSchema = z.object({
  token: z.string().min(1).meta({ param: { description: 'Token of a shared result' } }),
})

// Readable by anyone with the link: nothing here may identify the owner or the attempt.
// The answers are part of what the owner shares
export const sharedResultSchema = testAttemptSummarySchema
  .pick({ score: true, totalQuestions: true, percentage: true, completedAt: true })
  .extend({ answers: z.array(answerDetailSchema) })
  .meta({ id: 'SharedResult' })

const answerShape = {
  questionId: objectIdSchema,
  selectedOptionIndex: selectedOptionIndexSchema,
}

export const attemptAnswerSchema = z.object(answerShape).meta({ id: 'AttemptAnswer' })

// Same shape, own schema for the response side: Zod emits `additionalProperties: false` only for output,
// so sharing `AttemptAnswer` would make zod-openapi generate a duplicate `AttemptAnswerOutput`
export const savedAnswerSchema = z.object(answerShape).meta({ id: 'SavedAnswer' })

export const testAttemptSessionSchema = z
  .object({
    id: objectIdSchema,
    // Questions never include `isCorrect`: the client must not see the answer
    questions: z.array(questionResponseSchema),
    savedAnswers: z.array(savedAnswerSchema),
    // The resumed attempt's mode, which may differ from the one requested
    mode: attemptModeSchema,
    startedAt: isoDateTimeSchema,
    expiresAt: isoDateTimeSchema,
    // Lets the client correct for clock skew: remaining time = expiresAt - serverNow, counted from receipt
    serverNow: isoDateTimeSchema,
  })
  .meta({ id: 'TestAttemptSession' })

// An object with optional fields, so filters (e.g. a topic) can be added without breaking clients
export const startTestAttemptPayloadSchema = z
  .object({
    mode: attemptModeSchema
      .optional()
      .meta({
        description:
          'Defaults to `random`. Omitted, the active attempt is resumed whatever its mode; given, an active ' +
          'attempt in another mode is a 409',
      }),
    finishActiveAttempt: z
      .boolean()
      .optional()
      .meta({ description: 'Grade an active attempt in another mode from its saved answers, then start' }),
  })
  .meta({ id: 'StartTestAttemptPayload' })

export const mistakesSummarySchema = z
  .object({
    count: z.number().int().min(0).meta({ description: 'Questions whose latest answer was incorrect' }),
  })
  .meta({ id: 'MistakesSummary' })

export const saveTestAnswerPayloadSchema = attemptAnswerSchema

export const submitTestPayloadSchema = z
  .object({
    // Must cover exactly the questions issued for the attempt
    answers: z.array(attemptAnswerSchema),
  })
  .meta({ id: 'SubmitTestPayload' })

export const submitTestResultSchema = testAttemptSummarySchema
  .omit({ completedAt: true })
  .meta({ id: 'SubmitTestResult' })

export type FinishReason = z.infer<typeof finishReasonSchema>
export type AttemptMode = z.infer<typeof attemptModeSchema>
export type StartTestAttemptPayload = z.infer<typeof startTestAttemptPayloadSchema>
export type MistakesSummary = z.infer<typeof mistakesSummarySchema>
export type TestAttemptSummary = z.infer<typeof testAttemptSummarySchema>
export type TestAttemptListQuery = z.infer<typeof testAttemptListQuerySchema>
export type TestAttemptPage = z.infer<typeof testAttemptListResponseSchema>
export type AnswerDetail = z.infer<typeof answerDetailSchema>
export type TestAttemptDetail = z.infer<typeof testAttemptDetailSchema>
export type ShareLink = z.infer<typeof shareLinkSchema>
export type SharedResult = z.infer<typeof sharedResultSchema>
export type AttemptAnswer = z.infer<typeof attemptAnswerSchema>
export type SavedAnswer = z.infer<typeof savedAnswerSchema>
export type TestAttemptSession = z.infer<typeof testAttemptSessionSchema>
export type SubmitTestPayload = z.infer<typeof submitTestPayloadSchema>
export type SubmitTestResult = z.infer<typeof submitTestResultSchema>
