import type mongoose from 'mongoose'
import type { QuestionResponse } from '#shared/contract/questions'
import type {
  FinishReason,
  SavedAnswer,
  SubmitTestResult,
  TestAttemptSession,
  TestAttemptSummary,
} from '#shared/contract/tests'
import { ownerFilter, type AttemptOwner } from '~~/server/utils/attempt-owner'
import { Question, type QuestionDocument } from '~~/server/models/Question'
import { TestAttempt, type AnswerRecord, type TestAttemptRecord } from '~~/server/models/TestAttempt'

export const QUIZ_QUESTION_COUNT = 10
/** Absorbs network latency for the client's auto-submit at 0:00. */
export const SUBMIT_GRACE_SECONDS = 5

const MILLISECONDS_PER_SECOND = 1000

export interface QuestionRecord extends Pick<QuestionDocument, 'text' | 'options' | 'category' | 'difficulty'> {
  _id: mongoose.Types.ObjectId
}

export interface ActiveTestAttempt extends TestAttemptRecord {
  questionIds: Array<mongoose.Types.ObjectId>
  startedAt: Date
  expiresAt: Date
}

type GradedFields = Pick<TestAttemptRecord, 'score' | 'totalQuestions' | 'completedAt'>

export type CompletedTestAttempt = TestAttemptRecord & Required<GradedFields>

// Spelled out as a union, not derived via `typeof FIELDS[number]` from a `satisfies` literal: that pair of
// constructs breaks Nitro's unimport scan, which then injects no auto-imports into this file
type AttemptSummaryField = 'score' | 'totalQuestions' | 'completedAt' | 'startedAt' | 'finishReason' | 'mode'

/** Fields the history list reads: it skips `answers` and `questionIds`, the bulk of each document. */
export const ATTEMPT_SUMMARY_FIELDS: ReadonlyArray<AttemptSummaryField> = [
  'score',
  'totalQuestions',
  'completedAt',
  'startedAt',
  'finishReason',
  'mode',
]

export type AttemptSummaryRecord = Pick<TestAttemptRecord, '_id' | AttemptSummaryField>

type AttemptResult = AttemptSummaryRecord & Required<GradedFields>

interface AnswerInput {
  readonly questionId: string | mongoose.Types.ObjectId
  readonly selectedOptionIndex: number | null
}

interface CompleteAttemptInput {
  readonly attempt: ActiveTestAttempt
  readonly questions: ReadonlyArray<QuestionRecord>
  readonly answers: ReadonlyArray<AnswerInput>
  readonly finishReason: FinishReason
  readonly now: Date
}

export const getQuizDurationSeconds = (): number => Number(useRuntimeConfig().quizDurationSeconds)

/** The full duration is for `QUIZ_QUESTION_COUNT` questions: fewer questions keep the same pace per question. */
export const getAttemptDurationSeconds = (questionCount: number): number =>
  Math.ceil((getQuizDurationSeconds() * questionCount) / QUIZ_QUESTION_COUNT)

export const addSeconds = (date: Date, seconds: number): Date =>
  new Date(date.getTime() + seconds * MILLISECONDS_PER_SECOND)

/** An attempt whose `expiresAt` is before this moment is past its deadline plus grace. */
export const getExpiryCutoff = (now: Date): Date => addSeconds(now, -SUBMIT_GRACE_SECONDS)

export const isPastSubmitDeadline = (attempt: ActiveTestAttempt, now: Date): boolean =>
  attempt.expiresAt < getExpiryCutoff(now)

// Legacy documents have no `status`; they were always saved graded
export const isInProgress = (attempt: TestAttemptRecord): boolean => attempt.status === 'in_progress'

const attemptDataMissing = (): Error =>
  createError({ statusCode: 500, statusMessage: 'Test attempt data missing' })

export const attemptNotFound = (): Error => createError({ statusCode: 404, statusMessage: 'Test attempt not found' })

export const questionDataMissing = (): Error => createError({ statusCode: 500, statusMessage: 'Question data missing' })

export const toActiveAttempt = (attempt: TestAttemptRecord): ActiveTestAttempt => {
  const { questionIds, startedAt, expiresAt } = attempt
  if (!questionIds || !startedAt || !expiresAt) throw attemptDataMissing()
  return { ...attempt, questionIds, startedAt, expiresAt }
}

export const toCompletedAttempt = <Attempt extends GradedFields>(attempt: Attempt): Attempt & Required<GradedFields> => {
  const { score, totalQuestions, completedAt } = attempt
  if (score === undefined || totalQuestions === undefined || !completedAt) throw attemptDataMissing()
  return { ...attempt, score, totalQuestions, completedAt }
}

/** Finds an attempt of the owner; anyone else's attempt is a 404 too, so its existence isn't leaked. */
export const findOwnedAttempt = async (attemptId: string, owner: AttemptOwner): Promise<TestAttemptRecord> => {
  const attempt = await TestAttempt.findOne({ _id: attemptId, ...ownerFilter(owner) }).lean<TestAttemptRecord>()

  if (!attempt) throw attemptNotFound()

  return attempt
}

/** The attempt's questions, in the order they were issued. */
export const loadIssuedQuestions = async (
  questionIds: ReadonlyArray<mongoose.Types.ObjectId>,
): Promise<Array<QuestionRecord>> => {
  const questions = await Question.find({ _id: { $in: questionIds } }).lean<Array<QuestionRecord>>()
  const questionsById = new Map(questions.map((question) => [question._id.toString(), question]))

  return questionIds.map((questionId) => {
    const question = questionsById.get(questionId.toString())
    if (!question) throw questionDataMissing()
    return question
  })
}

/** Grades exactly the issued questions; a missing or `null` answer is incorrect. */
export const gradeAnswers = (
  questions: ReadonlyArray<QuestionRecord>,
  answers: ReadonlyArray<AnswerInput>,
): Array<AnswerRecord> => {
  const selectedOptionByQuestionId = new Map(
    answers.map((answer) => [answer.questionId.toString(), answer.selectedOptionIndex]),
  )

  return questions.map((question) => {
    const selectedOptionIndex = selectedOptionByQuestionId.get(question._id.toString()) ?? null
    const isCorrect =
      selectedOptionIndex !== null && question.options[selectedOptionIndex]?.isCorrect === true
    return { questionId: question._id, selectedOptionIndex, isCorrect }
  })
}

/**
 * Grades and completes an in-progress attempt in one conditional update, so concurrent submits grade
 * it once: whoever loses the race gets the stored result instead.
 */
export const completeAttempt = async ({
  attempt,
  questions,
  answers,
  finishReason,
  now,
}: CompleteAttemptInput): Promise<CompletedTestAttempt> => {
  const gradedAnswers = gradeAnswers(questions, answers)
  const score = gradedAnswers.filter((answer) => answer.isCorrect).length
  // A timed-out attempt ends at its deadline, however late it is finalized
  const completedAt = finishReason === 'timeout' ? attempt.expiresAt : now

  const completedAttempt = await TestAttempt.findOneAndUpdate(
    { _id: attempt._id, status: 'in_progress' },
    {
      $set: {
        status: 'completed',
        finishReason,
        answers: gradedAnswers,
        score,
        totalQuestions: attempt.questionIds.length,
        completedAt,
      },
    },
    { new: true },
  ).lean<TestAttemptRecord>()

  const storedAttempt = completedAttempt ?? (await TestAttempt.findById(attempt._id).lean<TestAttemptRecord>())

  if (!storedAttempt) throw attemptNotFound()

  return toCompletedAttempt(storedAttempt)
}

/** Completes an attempt past its deadline from the answers saved so far. */
export const timeOutAttempt = async (attempt: ActiveTestAttempt, now: Date): Promise<CompletedTestAttempt> =>
  completeAttempt({
    attempt,
    questions: await loadIssuedQuestions(attempt.questionIds),
    answers: attempt.answers,
    finishReason: 'timeout',
    now,
  })

/** Grades the owner's attempts past their deadline; `defineAttemptHandler` runs it before every attempt handler. */
export const finalizeExpiredAttempts = async (owner: AttemptOwner, now: Date): Promise<void> => {
  const expiredAttempts = await TestAttempt.find({
    ...ownerFilter(owner),
    status: 'in_progress',
    expiresAt: { $lt: getExpiryCutoff(now) },
  }).lean<Array<TestAttemptRecord>>()

  await Promise.all(
    expiredAttempts.map((expiredAttempt) => timeOutAttempt(toActiveAttempt(expiredAttempt), now)),
  )
}

const toPercentage = (score: number, totalQuestions: number): number =>
  Math.round((score / totalQuestions) * 100)

export const toQuestionResponse = (question: QuestionRecord): QuestionResponse => ({
  id: question._id.toString(),
  text: question.text,
  // Options never include isCorrect: the client must not see the answer
  options: question.options.map((option) => ({ text: option.text })),
  category: question.category,
  difficulty: question.difficulty,
})

const toSavedAnswer = (answer: AnswerRecord): SavedAnswer => ({
  questionId: answer.questionId.toString(),
  selectedOptionIndex: answer.selectedOptionIndex ?? null,
})

export const toTestAttemptSession = (
  attempt: ActiveTestAttempt,
  questions: ReadonlyArray<QuestionRecord>,
  now: Date,
): TestAttemptSession => ({
  id: attempt._id.toString(),
  questions: questions.map(toQuestionResponse),
  savedAnswers: attempt.answers.map(toSavedAnswer),
  mode: attempt.mode ?? 'random',
  startedAt: attempt.startedAt.toISOString(),
  expiresAt: attempt.expiresAt.toISOString(),
  serverNow: now.toISOString(),
})

export const toSubmitTestResult = (attempt: AttemptResult): SubmitTestResult => ({
  id: attempt._id.toString(),
  score: attempt.score,
  totalQuestions: attempt.totalQuestions,
  percentage: toPercentage(attempt.score, attempt.totalQuestions),
  // Legacy attempts predate timeouts: they were all submitted
  finishReason: attempt.finishReason ?? 'submitted',
  mode: attempt.mode ?? 'random',
  ...(attempt.startedAt ? { startedAt: attempt.startedAt.toISOString() } : {}),
})

export const toTestAttemptSummary = (attempt: AttemptResult): TestAttemptSummary => ({
  ...toSubmitTestResult(attempt),
  completedAt: attempt.completedAt.toISOString(),
})
