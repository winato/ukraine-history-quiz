import type mongoose from 'mongoose'
import type { AnswerDetail, FinishReason } from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { completeOnce, findExpiredAttempts } from '~~/server/utils/attempt-lifecycle'
import { ownerFilter, type AttemptOwner } from '~~/server/utils/attempt-owner'
import { gradeAnswers, type QuestionRecord, type QuizAnswerInput } from '~~/server/utils/quiz-grading'
import { toAnswerDetail } from '~~/server/utils/quiz-mappers'
import { Question } from '~~/server/models/Question'
import {
  TestAttempt,
  type ActiveTestAttempt,
  type AnswerRecord,
  type CompletedTestAttempt,
  type TestAttemptDocument,
  type TestAttemptRecord,
} from '~~/server/models/TestAttempt'

export const QUIZ_QUESTION_COUNT = 10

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

export type AttemptSummaryRecord = Pick<CompletedTestAttempt, '_id' | AttemptSummaryField>

type SharedResultField = 'score' | 'totalQuestions' | 'completedAt' | 'answers'

/** All that the public page of a shared result reads. */
export const SHARED_RESULT_FIELDS: ReadonlyArray<SharedResultField> = [
  'score',
  'totalQuestions',
  'completedAt',
  'answers',
]

export type SharedResultRecord = Pick<CompletedTestAttempt, SharedResultField>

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

export const isInProgress = (attempt: TestAttemptRecord): attempt is ActiveTestAttempt => attempt.status === 'in_progress'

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

/** The per-question review. It reveals correct answers: only for completed attempts. */
export const loadAnswerDetails = async (answers: ReadonlyArray<AnswerRecord>): Promise<Array<AnswerDetail>> => {
  const questions = await loadIssuedQuestions(answers.map((answer) => answer.questionId))

  return answers.map((answer, answerIndex) => {
    const question = questions[answerIndex]
    if (!question) throw apiError('DATA_MISSING', { statusMessage: 'Question data missing' })
    return toAnswerDetail(answer, question)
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

  return completeOnce<TestAttemptDocument, CompletedTestAttempt>(TestAttempt, attempt, {
    finishReason,
    now,
    gradedFields: { answers: gradedAnswers, score, totalQuestions: attempt.questionIds.length },
  })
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
  const expiredAttempts = await findExpiredAttempts<TestAttemptDocument, ActiveTestAttempt>(TestAttempt, ownerFilter(owner), now)

  await Promise.all(
    expiredAttempts.map((expiredAttempt) => completeAttemptFromSaved(expiredAttempt, 'timeout', now)),
  )
}
