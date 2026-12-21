import type { QuestionResponse } from '#shared/contract/questions'
import type {
  AnswerDetail,
  SavedAnswer,
  SharedResult,
  SubmitTestResult,
  TestAttemptSession,
  TestAttemptSummary,
} from '#shared/contract/tests'
import type { AttemptSummaryRecord, SharedResultRecord } from '~~/server/utils/quiz-attempts'
import type { QuestionRecord } from '~~/server/utils/quiz-grading'
import type { ActiveTestAttempt, AnswerRecord } from '~~/server/models/TestAttempt'

const toPercentage = (score: number, totalQuestions: number): number =>
  Math.round((score / totalQuestions) * 100)

// Options never include isCorrect: the client must not see the answer, except as `correctOptionIndex` after the attempt
const toClientOptions = (question: QuestionRecord): QuestionResponse['options'] =>
  question.options.map((option) => ({ text: option.text }))

export const toQuestionResponse = (question: QuestionRecord): QuestionResponse => ({
  id: question._id.toString(),
  text: question.text,
  options: toClientOptions(question),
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
  mode: attempt.mode,
  startedAt: attempt.startedAt.toISOString(),
  expiresAt: attempt.expiresAt.toISOString(),
  serverNow: now.toISOString(),
})

export const toSubmitTestResult = (attempt: AttemptSummaryRecord): SubmitTestResult => ({
  id: attempt._id.toString(),
  score: attempt.score,
  totalQuestions: attempt.totalQuestions,
  percentage: toPercentage(attempt.score, attempt.totalQuestions),
  finishReason: attempt.finishReason,
  mode: attempt.mode,
  ...(attempt.startedAt ? { startedAt: attempt.startedAt.toISOString() } : {}),
})

export const toTestAttemptSummary = (attempt: AttemptSummaryRecord): TestAttemptSummary => ({
  ...toSubmitTestResult(attempt),
  completedAt: attempt.completedAt.toISOString(),
})

// Public: list the fields one by one, never spread the attempt or its summary (they carry its id)
export const toSharedResult = (attempt: SharedResultRecord, answers: Array<AnswerDetail>): SharedResult => ({
  score: attempt.score,
  totalQuestions: attempt.totalQuestions,
  percentage: toPercentage(attempt.score, attempt.totalQuestions),
  completedAt: attempt.completedAt.toISOString(),
  answers,
})

export const toAnswerDetail = (answer: AnswerRecord, question: QuestionRecord): AnswerDetail => ({
  questionText: question.text,
  options: toClientOptions(question),
  selectedOptionIndex: answer.selectedOptionIndex ?? null,
  correctOptionIndex: question.options.findIndex((option) => option.isCorrect),
  isCorrect: answer.isCorrect ?? false,
})
