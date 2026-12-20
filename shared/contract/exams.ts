import { z } from 'zod'
import { isoDateTimeSchema, objectIdSchema } from './common'
import { finishReasonSchema } from './tests'

export const EXAM_TASK_TYPES = ['single', 'matching', 'ordering', 'multiple'] as const

/** Exam attempts per page of `GET /api/exam-attempts`. */
export const EXAM_HISTORY_PAGE_SIZE = 10

/** Matching (items 1–4) and ordering (positions 1–4) answers always have four slots. */
export const EXAM_ANSWER_SLOT_COUNT = 4

/** Tasks 28–30: at most three of the seven options can be marked. */
export const EXAM_MULTIPLE_MAX_MARKED = 3

const MAX_TASK_NUMBER = 30
const SINGLE_OPTION_MAX_INDEX = 3
const MATCHING_OPTION_MAX_INDEX = 4
const ORDERING_EVENT_MAX_INDEX = 3
const MULTIPLE_OPTION_MAX_INDEX = 6

export const examSlugSchema = z
  .string()
  .regex(/^[a-z\d-]+$/, 'Invalid exam slug')
  .meta({ description: 'Exam variant slug', example: 'nmt-2026-demo' })

export const examSlugParamsSchema = z.object({
  slug: examSlugSchema.meta({ param: { description: 'Exam variant slug' } }),
})

export const examAttemptIdParamsSchema = z.object({
  id: objectIdSchema.meta({ param: { description: 'Exam attempt ID' } }),
})

export const examTaskTypeSchema = z.enum(EXAM_TASK_TYPES).meta({
  id: 'ExamTaskType',
  description: '`single` 1–20, `matching` 21–24, `ordering` 25–27, `multiple` 28–30',
})

const taskNumberSchema = z.number().int().min(1).max(MAX_TASK_NUMBER)
const pointsSchema = z.number().int().min(0)

// --- Tasks, as the client sees them: never with the key ---

export const examImageSchema = z
  .object({
    src: z.string().meta({ description: 'Relative to the app base URL, e.g. `exams/nmt-2026-demo/task-01.webp`' }),
    alt: z.string(),
  })
  .meta({ id: 'ExamImage' })

const examTextBlockSchema = z.object({ kind: z.literal('text'), text: z.string() }).meta({ id: 'ExamTextBlock' })

const examQuoteBlockSchema = z
  .object({ kind: z.literal('quote'), text: z.string() })
  .meta({ id: 'ExamQuoteBlock', description: 'A quoted historical source, shown as a blockquote' })

const examImageBlockSchema = z
  .object({ kind: z.literal('image'), image: examImageSchema })
  .meta({ id: 'ExamImageBlock' })

export const examStemBlockSchema = z
  .discriminatedUnion('kind', [examTextBlockSchema, examQuoteBlockSchema, examImageBlockSchema])
  .meta({ id: 'ExamStemBlock' })

export const examChoiceSchema = z
  .object({ text: z.string().optional(), image: examImageSchema.optional() })
  .meta({ id: 'ExamChoice', description: 'Text, an image, or an image with its caption' })

const examTaskBaseShape = {
  number: taskNumberSchema,
  stem: z.array(examStemBlockSchema),
  maxPoints: z.number().int().min(1),
}

const singleExamTaskSchema = z
  .object({ ...examTaskBaseShape, type: z.literal('single'), options: z.array(examChoiceSchema) })
  .meta({ id: 'SingleExamTask', description: 'Four options А–Г, one correct' })

const matchingExamTaskSchema = z
  .object({
    ...examTaskBaseShape,
    type: z.literal('matching'),
    items: z.array(z.string()).meta({ description: 'Items 1–4' }),
    options: z.array(z.string()).meta({ description: 'Options А–Д' }),
  })
  .meta({ id: 'MatchingExamTask', description: 'Each item 1–4 matched with one of the options А–Д' })

const orderingExamTaskSchema = z
  .object({
    ...examTaskBaseShape,
    type: z.literal('ordering'),
    events: z.array(examChoiceSchema).meta({ description: 'Events А–Г' }),
  })
  .meta({ id: 'OrderingExamTask', description: 'Events А–Г put in chronological order' })

const multipleExamTaskSchema = z
  .object({ ...examTaskBaseShape, type: z.literal('multiple'), options: z.array(z.string()) })
  .meta({ id: 'MultipleExamTask', description: 'Seven options 1–7, exactly three correct' })

export const examTaskSchema = z
  .discriminatedUnion('type', [singleExamTaskSchema, matchingExamTaskSchema, orderingExamTaskSchema, multipleExamTaskSchema])
  .meta({ id: 'ExamTask' })

// --- Answers: every slot is nullable, so a partial answer can be saved ---

const answerSlotsSchema = (maxIndex: number): z.ZodArray<z.ZodNullable<z.ZodNumber>> =>
  z.array(z.number().int().min(0).max(maxIndex).nullable()).length(EXAM_ANSWER_SLOT_COUNT)

const singleExamAnswerShape = {
  taskNumber: taskNumberSchema,
  type: z.literal('single'),
  optionIndex: z.number().int().min(0).max(SINGLE_OPTION_MAX_INDEX).nullable(),
}

const matchingExamAnswerShape = {
  taskNumber: taskNumberSchema,
  type: z.literal('matching'),
  optionIndexes: answerSlotsSchema(MATCHING_OPTION_MAX_INDEX).meta({
    description: 'Item → option index; repeats are allowed, each pair is graded on its own',
  }),
}

const orderingExamAnswerShape = {
  taskNumber: taskNumberSchema,
  type: z.literal('ordering'),
  eventIndexes: answerSlotsSchema(ORDERING_EVENT_MAX_INDEX).meta({ description: 'Position → event index' }),
}

const multipleExamAnswerShape = {
  taskNumber: taskNumberSchema,
  type: z.literal('multiple'),
  markedOptionIndexes: z
    .array(z.number().int().min(0).max(MULTIPLE_OPTION_MAX_INDEX))
    .max(EXAM_MULTIPLE_MAX_MARKED)
    .refine((markedIndexes) => new Set(markedIndexes).size === markedIndexes.length, 'Options must be unique')
    .meta({ description: 'Marked options, at most three, unique' }),
}

type ExamAnswerUnionSchema = z.ZodDiscriminatedUnion<
  [
    z.ZodObject<typeof singleExamAnswerShape>,
    z.ZodObject<typeof matchingExamAnswerShape>,
    z.ZodObject<typeof orderingExamAnswerShape>,
    z.ZodObject<typeof multipleExamAnswerShape>,
  ]
>

/**
 * The same answer union for requests and responses, under different ids: Zod emits `additionalProperties:
 * false` only for output, so one shared schema would make zod-openapi generate duplicate `*Output` schemas.
 */
const createExamAnswerSchema = (idPrefix: '' | 'Saved'): ExamAnswerUnionSchema =>
  z
    .discriminatedUnion('type', [
      z.object(singleExamAnswerShape).meta({ id: `${idPrefix}SingleExamAnswer` }),
      z.object(matchingExamAnswerShape).meta({ id: `${idPrefix}MatchingExamAnswer` }),
      z.object(orderingExamAnswerShape).meta({ id: `${idPrefix}OrderingExamAnswer` }),
      z.object(multipleExamAnswerShape).meta({ id: `${idPrefix}MultipleExamAnswer` }),
    ])
    .meta({ id: `${idPrefix}ExamAnswer` })

export const examAnswerSchema = createExamAnswerSchema('')
export const savedExamAnswerSchema = createExamAnswerSchema('Saved')

// --- Variants and attempts ---

export const examVariantRefSchema = z
  .object({ slug: examSlugSchema, title: z.string(), year: z.number().int().min(2000).max(2100) })
  .meta({ id: 'ExamVariantRef' })

export const examVariantSummarySchema = examVariantRefSchema
  .extend({
    taskCount: z.number().int().min(1),
    maxPoints: z.number().int().min(1),
    durationSeconds: z.number().int().min(1),
    activeAttemptId: objectIdSchema.optional().meta({ description: 'The user\'s unfinished attempt on this variant' }),
    bestScore: pointsSchema.optional().meta({ description: 'Best score of the user\'s completed attempts' }),
  })
  .meta({ id: 'ExamVariantSummary' })

export const examVariantListSchema = z.array(examVariantSummarySchema).meta({ id: 'ExamVariantList' })

export const startExamAttemptPayloadSchema = z
  .object({
    finishActiveAttempt: z
      .boolean()
      .optional()
      .meta({ description: 'Grade an active attempt on another variant from its saved answers, then start' }),
  })
  .meta({ id: 'StartExamAttemptPayload' })

export const examAttemptSessionSchema = z
  .object({
    id: objectIdSchema,
    variant: examVariantRefSchema,
    tasks: z.array(examTaskSchema),
    savedAnswers: z.array(savedExamAnswerSchema),
    startedAt: isoDateTimeSchema,
    expiresAt: isoDateTimeSchema,
    // Lets the client correct for clock skew: remaining time = expiresAt - serverNow, counted from receipt
    serverNow: isoDateTimeSchema,
  })
  .meta({ id: 'ExamAttemptSession' })

export const saveExamAnswerPayloadSchema = examAnswerSchema

export const submitExamAttemptPayloadSchema = z
  .object({
    answers: z.array(examAnswerSchema).max(MAX_TASK_NUMBER).meta({
      description: 'Any subset of the tasks, one answer per task; a task without an answer scores 0',
    }),
  })
  .meta({ id: 'SubmitExamAttemptPayload' })

export const examAttemptSummarySchema = z
  .object({
    id: objectIdSchema,
    variant: examVariantRefSchema,
    score: pointsSchema,
    maxScore: z.number().int().min(1),
    finishReason: finishReasonSchema,
    startedAt: isoDateTimeSchema,
    completedAt: isoDateTimeSchema,
  })
  .meta({ id: 'ExamAttemptSummary' })

export const examAttemptListQuerySchema = z.object({
  cursor: z
    .string()
    .min(1)
    .optional()
    .meta({ param: { description: '`nextCursor` of the previous page; omit for the first page' } }),
})

export const examAttemptListResponseSchema = z
  .object({
    items: z.array(examAttemptSummarySchema).max(EXAM_HISTORY_PAGE_SIZE),
    nextCursor: z.string().nullable().meta({ description: '`null` on the last page' }),
  })
  .meta({ id: 'ExamAttemptPage' })

// --- Review of a completed attempt: each task with the user's answer, the key and the points ---

const reviewShape = { points: pointsSchema }

const singleExamTaskReviewSchema = singleExamTaskSchema
  .extend({
    ...reviewShape,
    selectedOptionIndex: z.number().int().min(0).nullable(),
    correctOptionIndex: z.number().int().min(0),
  })
  .meta({ id: 'SingleExamTaskReview' })

const matchingExamTaskReviewSchema = matchingExamTaskSchema
  .extend({
    ...reviewShape,
    selectedOptionIndexes: z.array(z.number().int().min(0).nullable()),
    correctOptionIndexes: z.array(z.number().int().min(0)),
  })
  .meta({ id: 'MatchingExamTaskReview' })

const orderingExamTaskReviewSchema = orderingExamTaskSchema
  .extend({
    ...reviewShape,
    selectedEventIndexes: z.array(z.number().int().min(0).nullable()),
    correctEventIndexes: z.array(z.number().int().min(0)),
  })
  .meta({ id: 'OrderingExamTaskReview' })

const multipleExamTaskReviewSchema = multipleExamTaskSchema
  .extend({
    ...reviewShape,
    markedOptionIndexes: z.array(z.number().int().min(0)),
    correctOptionIndexes: z.array(z.number().int().min(0)),
  })
  .meta({ id: 'MultipleExamTaskReview' })

export const examTaskReviewSchema = z
  .discriminatedUnion('type', [
    singleExamTaskReviewSchema,
    matchingExamTaskReviewSchema,
    orderingExamTaskReviewSchema,
    multipleExamTaskReviewSchema,
  ])
  .meta({ id: 'ExamTaskReview' })

export const examSectionScoreSchema = z
  .object({
    type: examTaskTypeSchema,
    firstTaskNumber: taskNumberSchema,
    lastTaskNumber: taskNumberSchema,
    score: pointsSchema,
    maxScore: z.number().int().min(1),
  })
  .meta({ id: 'ExamSectionScore', description: 'Totals of one run of same-type tasks, e.g. 1–20' })

export const examAttemptDetailSchema = examAttemptSummarySchema
  .extend({ sections: z.array(examSectionScoreSchema), tasks: z.array(examTaskReviewSchema) })
  .meta({ id: 'ExamAttemptDetail' })

export type ExamTaskType = z.infer<typeof examTaskTypeSchema>
export type ExamImage = z.infer<typeof examImageSchema>
export type ExamStemBlock = z.infer<typeof examStemBlockSchema>
export type ExamChoice = z.infer<typeof examChoiceSchema>
export type ExamTaskResponse = z.infer<typeof examTaskSchema>
export type ExamAnswer = z.infer<typeof examAnswerSchema>
export type SavedExamAnswer = z.infer<typeof savedExamAnswerSchema>
export type ExamVariantRef = z.infer<typeof examVariantRefSchema>
export type ExamVariantSummary = z.infer<typeof examVariantSummarySchema>
export type StartExamAttemptPayload = z.infer<typeof startExamAttemptPayloadSchema>
export type ExamAttemptSession = z.infer<typeof examAttemptSessionSchema>
export type SubmitExamAttemptPayload = z.infer<typeof submitExamAttemptPayloadSchema>
export type ExamAttemptSummary = z.infer<typeof examAttemptSummarySchema>
export type ExamAttemptListQuery = z.infer<typeof examAttemptListQuerySchema>
export type ExamAttemptPage = z.infer<typeof examAttemptListResponseSchema>
export type ExamTaskReview = z.infer<typeof examTaskReviewSchema>
export type ExamSectionScore = z.infer<typeof examSectionScoreSchema>
export type ExamAttemptDetail = z.infer<typeof examAttemptDetailSchema>
