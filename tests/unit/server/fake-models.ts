import mongoose from 'mongoose'
import { vi } from 'vitest'
import type { QuestionRecord } from '~~/server/utils/quiz-grading'
import type { AnswerRecord, TestAttemptFields, TestAttemptRecord } from '~~/server/models/TestAttempt'
import type { ExamAnswerRecord, ExamAttemptRecord } from '~~/server/models/ExamAttempt'

/**
 * In-memory stand-ins for the Mongoose models, so handler specs run the real attempt logic
 * (`server/utils/quiz-attempts.ts`) against stored documents. They understand only the filters and
 * updates the handlers use. Wire them in with:
 * `vi.mock('~~/server/models/TestAttempt', async () => ({ TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel }))`
 */

type StoredDocument = Record<string, unknown>
type Filter = Record<string, unknown>

interface LeanQuery<Value> {
  readonly lean: () => Promise<Value>
  readonly sort: (sortSpec: Record<string, 1 | -1>) => LeanQuery<Value>
  readonly select: (fields: ReadonlyArray<string>) => LeanQuery<Value>
  readonly limit: (maxDocuments: number) => LeanQuery<Value>
}

interface FakeStore {
  attempts: Array<TestAttemptRecord>
  examAttempts: Array<ExamAttemptRecord>
  questions: Array<QuestionRecord>
}

const store: FakeStore = { attempts: [], examAttempts: [], questions: [] }

const toComparable = (value: unknown): unknown =>
  value instanceof mongoose.Types.ObjectId ? value.toString() : value instanceof Date ? value.getTime() : value

const isOperatorObject = (condition: unknown): condition is Record<string, unknown> =>
  typeof condition === 'object' &&
  condition !== null &&
  !(condition instanceof mongoose.Types.ObjectId) &&
  !(condition instanceof Date)

const matchesCondition = (actualValue: unknown, condition: unknown): boolean => {
  if (!isOperatorObject(condition)) return toComparable(actualValue) === toComparable(condition)
  return Object.entries(condition).every(([operator, operand]) => {
    const actual = toComparable(actualValue) as number | string
    const expected = toComparable(operand) as number | string
    if (operator === '$lt') return actualValue !== undefined && actual < expected
    if (operator === '$gte') return actualValue !== undefined && actual >= expected
    if (operator === '$ne') return actual !== expected
    if (operator === '$in') return (operand as Array<unknown>).map(toComparable).includes(actual)
    throw new Error(`Fake models do not support ${operator}`)
  })
}

const matchesFilter = (storedDocument: StoredDocument, filter: Filter): boolean =>
  Object.entries(filter).every(([field, condition]) =>
    field === '$or'
      ? (condition as Array<Filter>).some((alternative) => matchesFilter(storedDocument, alternative))
      : matchesCondition(storedDocument[field], condition),
  )

const compareBySortSpec = (
  first: StoredDocument,
  second: StoredDocument,
  sortSpec: Record<string, 1 | -1>,
): number =>
  Object.entries(sortSpec).reduce((previousOrder, [sortField, sortDirection]) => {
    if (previousOrder !== 0) return previousOrder
    const firstValue = toComparable(first[sortField]) as number | string
    const secondValue = toComparable(second[sortField]) as number | string
    if (firstValue === secondValue) return 0
    return firstValue > secondValue ? sortDirection : -sortDirection
  }, 0)

// Like a MongoDB projection: `_id` plus the selected fields, so a handler reading an unselected field fails its spec
const projectDocument = (storedDocument: unknown, fields: ReadonlyArray<string>): unknown => {
  if (storedDocument === null || typeof storedDocument !== 'object') return storedDocument
  const documentFields = storedDocument as StoredDocument
  return Object.fromEntries(
    ['_id', ...fields].filter((field) => field in documentFields).map((field) => [field, documentFields[field]]),
  )
}

// The aggregation stages the handlers use, and only in the forms they use them
type PipelineStage =
  | { readonly $match: Filter }
  | { readonly $sort: Record<string, 1 | -1> }
  | { readonly $unwind: string }
  | { readonly $group: { readonly _id: string } & Record<string, unknown> }
  | { readonly $sample: { readonly size: number } }

const readFieldPath = (storedDocument: StoredDocument, fieldPath: string): unknown =>
  fieldPath
    .replace(/^\$/, '')
    .split('.')
    .reduce<unknown>((value, segment) => (value as StoredDocument | undefined)?.[segment], storedDocument)

const unwindDocuments = (documents: Array<StoredDocument>, fieldPath: string): Array<StoredDocument> => {
  const field = fieldPath.replace(/^\$/, '')
  return documents.flatMap((storedDocument) =>
    ((storedDocument[field] as Array<unknown> | undefined) ?? []).map((element) => ({ ...storedDocument, [field]: element })),
  )
}

// `{ _id: '$path', name: { $first: '$path' } }` only; groups keep the order in which they first appear
const groupDocuments = (
  documents: Array<StoredDocument>,
  { _id: groupKeyPath, ...accumulators }: { readonly _id: string } & Record<string, unknown>,
): Array<StoredDocument> => {
  const groupsByKey = documents.reduce((groups, storedDocument) => {
    const groupKey = readFieldPath(storedDocument, groupKeyPath)
    const comparableKey = String(toComparable(groupKey))
    if (groups.has(comparableKey)) return groups
    const accumulatedFields = Object.entries(accumulators).map(([outputField, accumulator]) => {
      const { $first: firstPath } = accumulator as { $first?: string }
      if (firstPath === undefined) throw new Error('Fake models support only $first in $group')
      return [outputField, readFieldPath(storedDocument, firstPath)]
    })
    return new Map([...groups, [comparableKey, { _id: groupKey, ...Object.fromEntries(accumulatedFields) }]])
  }, new Map<string, StoredDocument>())
  return [...groupsByKey.values()]
}

const runPipelineStage = (documents: Array<StoredDocument>, stage: PipelineStage): Array<StoredDocument> => {
  if ('$match' in stage) return documents.filter((storedDocument) => matchesFilter(storedDocument, stage.$match))
  if ('$sort' in stage) return documents.toSorted((first, second) => compareBySortSpec(first, second, stage.$sort))
  if ('$unwind' in stage) return unwindDocuments(documents, stage.$unwind)
  if ('$group' in stage) return groupDocuments(documents, stage.$group)
  // `$sample` is random in MongoDB; here it takes the first documents, so specs stay deterministic
  return documents.slice(0, stage.$sample.size)
}

const runPipeline = (documents: ReadonlyArray<unknown>, pipeline: ReadonlyArray<PipelineStage>): Array<StoredDocument> =>
  pipeline.reduce(runPipelineStage, documents as Array<StoredDocument>)

const createLeanQuery = <Value>(resolveValue: () => Value): LeanQuery<Value> => ({
  // No cloning: ObjectId and Date lose their prototypes in structuredClone; the store is never mutated
  lean: async (): Promise<Value> => resolveValue(),
  sort: (sortSpec: Record<string, 1 | -1>): LeanQuery<Value> =>
    createLeanQuery(() => {
      const unsortedValue = resolveValue()
      if (!Array.isArray(unsortedValue)) return unsortedValue
      return [...unsortedValue].toSorted((first: StoredDocument, second: StoredDocument) =>
        compareBySortSpec(first, second, sortSpec),
      ) as Value
    }),
  select: (fields: ReadonlyArray<string>): LeanQuery<Value> =>
    createLeanQuery(() => {
      const fullValue = resolveValue()
      return (
        Array.isArray(fullValue)
          ? fullValue.map((storedDocument) => projectDocument(storedDocument, fields))
          : projectDocument(fullValue, fields)
      ) as Value
    }),
  limit: (maxDocuments: number): LeanQuery<Value> =>
    createLeanQuery(() => {
      const unlimitedValue = resolveValue()
      return (Array.isArray(unlimitedValue) ? unlimitedValue.slice(0, maxDocuments) : unlimitedValue) as Value
    }),
})

interface FieldsUpdate {
  readonly $set?: StoredDocument
  readonly $unset?: Record<string, 1>
}

/** Of pipeline updates, only `[{ $set: { field: { $ifNull: ['$field', value] } } }]`, as sharing sends it. */
type AttemptUpdate = FieldsUpdate | readonly [{ readonly $set: Record<string, { readonly $ifNull: readonly [string, unknown] }> }]

const isPipelineUpdate = (update: AttemptUpdate): update is Extract<AttemptUpdate, ReadonlyArray<unknown>> => Array.isArray(update)

const applyUpdate = (storedDocument: StoredDocument, update: AttemptUpdate): StoredDocument => {
  if (isPipelineUpdate(update)) {
    const resolvedFields = Object.entries(update[0].$set).map(([field, { $ifNull: [fieldPath, fallbackValue] }]) => [
      field,
      readFieldPath(storedDocument, fieldPath) ?? fallbackValue,
    ])
    return { ...storedDocument, ...Object.fromEntries(resolvedFields) }
  }
  const unsetFields = Object.keys(update.$unset ?? {})
  return Object.fromEntries(
    Object.entries({ ...storedDocument, ...update.$set }).filter(([field]) => !unsetFields.includes(field)),
  )
}

interface StoredAttempt {
  readonly _id: mongoose.Types.ObjectId
}

/** Read and write access to one store collection, so both attempt models share the query fakes. */
interface FakeCollection<Attempt extends StoredAttempt> {
  readonly read: () => Array<Attempt>
  readonly write: (attempts: Array<Attempt>) => void
}

const testAttemptCollection: FakeCollection<TestAttemptRecord> = {
  read: () => store.attempts,
  write: (attempts) => {
    store.attempts = attempts
  },
}

const examAttemptCollection: FakeCollection<ExamAttemptRecord> = {
  read: () => store.examAttempts,
  write: (attempts) => {
    store.examAttempts = attempts
  },
}

const findInCollection = <Attempt extends StoredAttempt>(collection: FakeCollection<Attempt>, filter: Filter): Array<Attempt> =>
  collection.read().filter((attempt) => matchesFilter(attempt as unknown as StoredDocument, filter))

const replaceInCollection = <Attempt extends StoredAttempt>(collection: FakeCollection<Attempt>, updatedAttempt: Attempt): void => {
  collection.write(collection.read().map((attempt) => (attempt._id.equals(updatedAttempt._id) ? updatedAttempt : attempt)))
}

const findAttempts = (filter: Filter): Array<TestAttemptRecord> => findInCollection(testAttemptCollection, filter)

const replaceAttempt = (updatedAttempt: TestAttemptRecord): void => replaceInCollection(testAttemptCollection, updatedAttempt)

// The queries both attempt models answer the same way
const createAttemptQueries = <Attempt extends StoredAttempt>(collection: FakeCollection<Attempt>) => ({
  find: vi.fn((filter: Filter) => createLeanQuery(() => findInCollection(collection, filter))),
  findOne: vi.fn((filter: Filter) => createLeanQuery(() => findInCollection(collection, filter)[0] ?? null)),
  findById: vi.fn((attemptId: mongoose.Types.ObjectId) =>
    createLeanQuery(() => findInCollection(collection, { _id: attemptId })[0] ?? null),
  ),
  findOneAndUpdate: vi.fn((filter: Filter, update: AttemptUpdate) =>
    createLeanQuery(() => {
      const [matchedAttempt] = findInCollection(collection, filter)
      if (!matchedAttempt) return null
      const updatedAttempt = applyUpdate(matchedAttempt as unknown as StoredDocument, update) as unknown as Attempt
      replaceInCollection(collection, updatedAttempt)
      return updatedAttempt
    }),
  ),
  aggregate: vi.fn(async (pipeline: Array<PipelineStage>) => runPipeline(collection.read(), pipeline)),
  exists: vi.fn(async (filter: Filter) => {
    const [matchedAttempt] = findInCollection(collection, filter)
    return matchedAttempt ? { _id: matchedAttempt._id } : null
  }),
  create: vi.fn(async (attemptInput: Omit<Attempt, '_id'>) => {
    const createdAttempt = { _id: new mongoose.Types.ObjectId(), ...attemptInput } as Attempt
    collection.write([...collection.read(), createdAttempt])
    return { toObject: (): Attempt => createdAttempt }
  }),
  deleteOne: vi.fn(async (filter: Filter) => {
    const remainingAttempts = collection
      .read()
      .filter((attempt) => !matchesFilter(attempt as unknown as StoredDocument, filter))
    const deletedCount = collection.read().length - remainingAttempts.length
    collection.write(remainingAttempts)
    return { deletedCount }
  }),
})

interface AnswerReplacePipelineStage<Answer> {
  readonly $set: { readonly answers: { readonly $concatArrays: [unknown, Array<Answer>] } }
}

export const fakeTestAttemptModel = {
  ...createAttemptQueries(testAttemptCollection),
  // Only the pipeline that replaces one question's answer, as `answers.put.ts` sends it
  updateOne: vi.fn(async (filter: Filter, [stage]: [AnswerReplacePipelineStage<AnswerRecord>]) => {
    const [matchedAttempt] = findAttempts(filter)
    if (!matchedAttempt) return { matchedCount: 0 }
    const [newAnswer] = stage.$set.answers.$concatArrays[1]
    if (!newAnswer) throw new Error('Pipeline has no answer')
    replaceAttempt({
      ...matchedAttempt,
      answers: [
        ...matchedAttempt.answers.filter((answer) => !answer.questionId.equals(newAnswer.questionId)),
        newAnswer,
      ],
    })
    return { matchedCount: 1 }
  }),
  // Only `{ $set, $unset }` updates, as the guest claim sends them; a spec can make it throw a duplicate-key error
  updateMany: vi.fn(async (filter: Filter, update: FieldsUpdate) => {
    const matchedAttempts = findAttempts(filter)
    matchedAttempts.forEach((matchedAttempt) =>
      replaceAttempt(applyUpdate(matchedAttempt as unknown as StoredDocument, update) as unknown as TestAttemptRecord),
    )
    return { matchedCount: matchedAttempts.length, modifiedCount: matchedAttempts.length }
  }),
}

export const fakeExamAttemptModel = {
  ...createAttemptQueries(examAttemptCollection),
  // Only the pipeline that replaces one task's answer, as the exam `answers.put.ts` sends it
  updateOne: vi.fn(async (filter: Filter, [stage]: [AnswerReplacePipelineStage<ExamAnswerRecord>]) => {
    const [matchedAttempt] = findInCollection(examAttemptCollection, filter)
    if (!matchedAttempt) return { matchedCount: 0 }
    const [newAnswer] = stage.$set.answers.$concatArrays[1]
    if (!newAnswer) throw new Error('Pipeline has no answer')
    replaceInCollection(examAttemptCollection, {
      ...matchedAttempt,
      answers: [...matchedAttempt.answers.filter((answer) => answer.taskNumber !== newAnswer.taskNumber), newAnswer],
    })
    return { matchedCount: 1 }
  }),
}

const findQuestions = (filter: Filter): Array<QuestionRecord> =>
  store.questions.filter((question) => matchesFilter(question as unknown as StoredDocument, filter))

export const fakeQuestionModel = {
  find: vi.fn((filter: Filter) => createLeanQuery(() => findQuestions(filter))),
  findById: vi.fn((questionId: mongoose.Types.ObjectId) =>
    createLeanQuery(() => findQuestions({ _id: questionId })[0] ?? null),
  ),
  aggregate: vi.fn(async (pipeline: Array<PipelineStage>) => runPipeline(store.questions, pipeline)),
}

export const resetFakeModels = (questions: Array<QuestionRecord> = []): void => {
  store.attempts = []
  store.examAttempts = []
  store.questions = [...questions]
}

const FAKE_ATTEMPT_DURATION_MILLISECONDS = 600_000

/**
 * Owned by a random user unless `attempt` sets `userId` or `guestId`; completed (submitted, 0 of 1, now) unless
 * it sets `status`. Pass `startedAt: undefined` for an attempt saved before start times were stored.
 */
export const insertFakeAttempt = (
  attempt: Partial<TestAttemptFields & Pick<TestAttemptRecord, '_id'>>,
): TestAttemptRecord => {
  const hasOwner = attempt.userId !== undefined || attempt.guestId !== undefined
  const status = attempt.status ?? 'completed'
  const startedAt = attempt.startedAt ?? new Date()
  const storedAttempt = {
    _id: new mongoose.Types.ObjectId(),
    ...(hasOwner ? {} : { userId: new mongoose.Types.ObjectId() }),
    status,
    mode: 'random',
    questionIds: [],
    startedAt,
    expiresAt: new Date(startedAt.getTime() + FAKE_ATTEMPT_DURATION_MILLISECONDS),
    answers: [],
    ...(status === 'completed' ? { finishReason: 'submitted', score: 0, totalQuestions: 1, completedAt: new Date() } : {}),
    ...attempt,
    // The spread hides from TypeScript that the fields follow `status`
  } as TestAttemptRecord
  store.attempts = [...store.attempts, storedAttempt]
  return storedAttempt
}

export const getFakeAttempts = (): Array<TestAttemptRecord> => [...store.attempts]

/** Questions where option 0 is always correct, like the e2e fixtures. */
export const buildFakeQuestions = (questionCount: number): Array<QuestionRecord> =>
  Array.from({ length: questionCount }, (_unused, questionIndex) => ({
    _id: new mongoose.Types.ObjectId(),
    text: `Питання ${questionIndex + 1}`,
    options: [
      { text: 'Правильна', isCorrect: true },
      { text: 'Хибна 1', isCorrect: false },
      { text: 'Хибна 2', isCorrect: false },
      { text: 'Хибна 3', isCorrect: false },
    ],
    category: 'Козацька доба',
    difficulty: 'medium',
  }))

export interface FakeGradedAnswer {
  readonly question: QuestionRecord
  readonly isCorrect: boolean | null
}

/** A completed attempt of `userId` with these graded answers; `isCorrect: null` is an unanswered question. */
export const insertFakeCompletedAttempt = (
  userId: mongoose.Types.ObjectId,
  completedAt: Date,
  gradedAnswers: ReadonlyArray<FakeGradedAnswer>,
): TestAttemptRecord =>
  insertFakeAttempt({
    userId,
    status: 'completed',
    finishReason: 'submitted',
    questionIds: gradedAnswers.map(({ question }) => question._id),
    startedAt: new Date(completedAt.getTime() - 60_000),
    expiresAt: completedAt,
    completedAt,
    answers: gradedAnswers.map(({ question, isCorrect }) => ({
      questionId: question._id,
      selectedOptionIndex: isCorrect === null ? null : 0,
      isCorrect: isCorrect ?? false,
    })),
    score: gradedAnswers.filter(({ isCorrect }) => isCorrect === true).length,
    totalQuestions: gradedAnswers.length,
  })

/** An exam attempt owned by a random user unless `attempt` sets `userId`; in progress on the 2026 demo by default. */
export const insertFakeExamAttempt = (attempt: Partial<ExamAttemptRecord>): ExamAttemptRecord => {
  const startedAt = attempt.startedAt ?? new Date()
  const storedAttempt: ExamAttemptRecord = {
    _id: new mongoose.Types.ObjectId(),
    userId: new mongoose.Types.ObjectId(),
    variantSlug: 'nmt-2026-demo',
    status: 'in_progress',
    startedAt,
    expiresAt: new Date(startedAt.getTime() + 3_600_000),
    answers: [],
    ...attempt,
  }
  store.examAttempts = [...store.examAttempts, storedAttempt]
  return storedAttempt
}

export const getFakeExamAttempts = (): Array<ExamAttemptRecord> => [...store.examAttempts]
