import type mongoose from 'mongoose'
import type { FinishReason } from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { completeOnce, findExpiredAttempts } from '~~/server/utils/attempt-lifecycle'
import { ownerFilter, type AttemptOwner } from '~~/server/utils/attempt-owner'
import { gradeAnswers, type QuestionRecord, type QuizAnswerInput } from '~~/server/utils/quiz-grading'
import { Question } from '~~/server/models/Question'
import { TestAttempt, type TestAttemptDocument, type TestAttemptRecord } from '~~/server/models/TestAttempt'

export const QUIZ_QUESTION_COUNT = 10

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

export type AttemptResult = AttemptSummaryRecord & Required<GradedFields>

interface CompleteAttemptInput {
  readonly attempt: ActiveTestAttempt
  readonly questions: ReadonlyArray<QuestionRecord>
  readonly answers: ReadonlyArray<QuizAnswerInput>
  readonly finishReason: FinishReason
  readonly now: Date
}

export const getQuizDurationSeconds = (): number => Number(useRuntimeConfig().quizDurationSeconds)

/** The full duration is for `QUIZ_QUESTION_COUNT` questions: fewer questions keep the same pace per question. */
export const getAttemptDurationSeconds = (questionCount: number): number =>
  Math.ceil((getQuizDurationSeconds() * questionCount) / QUIZ_QUESTION_COUNT)

// Legacy documents have no `status`; they were always saved graded
export const isInProgress = (attempt: TestAttemptRecord): boolean => attempt.status === 'in_progress'

export const toActiveAttempt = (attempt: TestAttemptRecord): ActiveTestAttempt => {
  const { questionIds, startedAt, expiresAt } = attempt
  if (!questionIds || !startedAt || !expiresAt) throw apiError('DATA_MISSING')
  return { ...attempt, questionIds, startedAt, expiresAt }
}

export const toCompletedAttempt = <Attempt extends GradedFields>(attempt: Attempt): Attempt & Required<GradedFields> => {
  const { score, totalQuestions, completedAt } = attempt
  if (score === undefined || totalQuestions === undefined || !completedAt) throw apiError('DATA_MISSING')
  return { ...attempt, score, totalQuestions, completedAt }
}

/** Finds an attempt of the owner; anyone else's attempt is a 404 too, so its existence isn't leaked. */
export const findOwnedAttempt = async (attemptId: string, owner: AttemptOwner): Promise<TestAttemptRecord> => {
  const attempt = await TestAttempt.findOne({ _id: attemptId, ...ownerFilter(owner) }).lean<TestAttemptRecord>()

  if (!attempt) throw apiError('ATTEMPT_NOT_FOUND')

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
    if (!question) throw apiError('DATA_MISSING', { statusMessage: 'Question data missing' })
    return question
  })
}

/** Grades and completes an in-progress attempt; concurrent submits grade it once (`completeOnce`). */
export const completeAttempt = async ({
  attempt,
  questions,
  answers,
  finishReason,
  now,
}: CompleteAttemptInput): Promise<CompletedTestAttempt> => {
  const gradedAnswers = gradeAnswers(questions, answers)
  const score = gradedAnswers.filter((answer) => answer.isCorrect).length

  const storedAttempt = await completeOnce<TestAttemptDocument, TestAttemptRecord>(TestAttempt, attempt, {
    finishReason,
    now,
    gradedFields: { answers: gradedAnswers, score, totalQuestions: attempt.questionIds.length },
  })

  return toCompletedAttempt(storedAttempt)
}

/** Completes an attempt from the answers saved so far: past its deadline, or ended by the user. */
export const completeAttemptFromSaved = async (
  attempt: ActiveTestAttempt,
  finishReason: FinishReason,
  now: Date,
): Promise<CompletedTestAttempt> =>
  completeAttempt({
    attempt,
    questions: await loadIssuedQuestions(attempt.questionIds),
    answers: attempt.answers,
    finishReason,
    now,
  })

/** Grades the owner's attempts past their deadline; quiz routes pass it to `defineAttemptHandler` as `finalize`. */
export const finalizeExpiredAttempts = async (owner: AttemptOwner, now: Date): Promise<void> => {
  const expiredAttempts = await findExpiredAttempts<TestAttemptDocument, TestAttemptRecord>(TestAttempt, ownerFilter(owner), now)

  await Promise.all(
    expiredAttempts.map((expiredAttempt) => completeAttemptFromSaved(toActiveAttempt(expiredAttempt), 'timeout', now)),
  )
}
