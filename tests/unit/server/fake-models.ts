import mongoose from 'mongoose'
import { vi } from 'vitest'
import type { QuestionRecord } from '~~/server/utils/test-attempts'
import type { AnswerRecord, TestAttemptRecord } from '~~/server/models/TestAttempt'

/**
 * In-memory stand-ins for the Mongoose models, so handler specs run the real attempt logic
 * (`server/utils/test-attempts.ts`) against stored documents. They understand only the filters and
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
  questions: Array<QuestionRecord>
}

const store: FakeStore = { attempts: [], questions: [] }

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

const findAttempts = (filter: Filter): Array<TestAttemptRecord> =>
  store.attempts.filter((attempt) => matchesFilter(attempt as unknown as StoredDocument, filter))

const replaceAttempt = (updatedAttempt: TestAttemptRecord): void => {
  store.attempts = store.attempts.map((attempt) =>
    attempt._id.equals(updatedAttempt._id) ? updatedAttempt : attempt,
  )
}

interface AnswerReplacePipelineStage {
  readonly $set: { readonly answers: { readonly $concatArrays: [unknown, Array<AnswerRecord>] } }
}

export const fakeTestAttemptModel = {
  find: vi.fn((filter: Filter) => createLeanQuery(() => findAttempts(filter))),
  findOne: vi.fn((filter: Filter) => createLeanQuery(() => findAttempts(filter)[0] ?? null)),
  findById: vi.fn((attemptId: mongoose.Types.ObjectId) =>
    createLeanQuery(() => findAttempts({ _id: attemptId })[0] ?? null),
  ),
  findOneAndUpdate: vi.fn((filter: Filter, update: { $set: Partial<TestAttemptRecord> }) =>
    createLeanQuery(() => {
      const [matchedAttempt] = findAttempts(filter)
      if (!matchedAttempt) return null
      const updatedAttempt = { ...matchedAttempt, ...update.$set }
      replaceAttempt(updatedAttempt)
      return updatedAttempt
    }),
  ),
  // Only the pipeline that replaces one question's answer, as `answers.put.ts` sends it
  updateOne: vi.fn(async (filter: Filter, [stage]: [AnswerReplacePipelineStage]) => {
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
  updateMany: vi.fn(async (filter: Filter, update: { $set: Partial<TestAttemptRecord>; $unset?: Record<string, 1> }) => {
    const matchedAttempts = findAttempts(filter)
    const unsetFields = Object.keys(update.$unset ?? {})
    matchedAttempts.forEach((matchedAttempt) =>
      replaceAttempt(
        Object.fromEntries(
          Object.entries({ ...matchedAttempt, ...update.$set }).filter(([field]) => !unsetFields.includes(field)),
        ) as unknown as TestAttemptRecord,
      ),
    )
    return { matchedCount: matchedAttempts.length, modifiedCount: matchedAttempts.length }
  }),
  aggregate: vi.fn(async (pipeline: Array<PipelineStage>) => runPipeline(store.attempts, pipeline)),
  exists: vi.fn(async (filter: Filter) => findAttempts(filter)[0] ? { _id: findAttempts(filter)[0]!._id } : null),
  create: vi.fn(async (attemptInput: Omit<TestAttemptRecord, '_id'>) => {
    const createdAttempt: TestAttemptRecord = { _id: new mongoose.Types.ObjectId(), ...attemptInput }
    store.attempts = [...store.attempts, createdAttempt]
    return { toObject: (): TestAttemptRecord => createdAttempt }
  }),
  deleteOne: vi.fn(async (filter: Filter) => {
    const remainingAttempts = store.attempts.filter(
      (attempt) => !matchesFilter(attempt as unknown as StoredDocument, filter),
    )
    const deletedCount = store.attempts.length - remainingAttempts.length
    store.attempts = remainingAttempts
    return { deletedCount }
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
  store.questions = [...questions]
}

/** Owned by a random user unless `attempt` sets `userId` or `guestId`. */
export const insertFakeAttempt = (attempt: Partial<TestAttemptRecord>): TestAttemptRecord => {
  const hasOwner = attempt.userId !== undefined || attempt.guestId !== undefined
  const storedAttempt: TestAttemptRecord = {
    _id: new mongoose.Types.ObjectId(),
    ...(hasOwner ? {} : { userId: new mongoose.Types.ObjectId() }),
    answers: [],
    ...attempt,
  }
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
