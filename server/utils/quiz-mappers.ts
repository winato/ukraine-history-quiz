import type { QuestionResponse } from '#shared/contract/questions'
import type {
  AnswerDetail,
  SavedAnswer,
  SubmitTestResult,
  TestAttemptSession,
  TestAttemptSummary,
} from '#shared/contract/tests'
import type { ActiveTestAttempt, AttemptResult } from '~~/server/utils/quiz-attempts'
import type { QuestionRecord } from '~~/server/utils/quiz-grading'
import type { AnswerRecord } from '~~/server/models/TestAttempt'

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

export const toAnswerDetail = (answer: AnswerRecord, question: QuestionRecord): AnswerDetail => ({
  questionText: question.text,
  options: toClientOptions(question),
  selectedOptionIndex: answer.selectedOptionIndex ?? null,
  correctOptionIndex: question.options.findIndex((option) => option.isCorrect),
  isCorrect: answer.isCorrect ?? false,
})
