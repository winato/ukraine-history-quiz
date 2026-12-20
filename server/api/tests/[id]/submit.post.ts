import {
  submitTestPayloadSchema,
  testAttemptIdParamsSchema,
  type AttemptAnswer,
  type SubmitTestResult,
} from '#shared/contract/tests'
import { connectToDatabase } from '~~/server/utils/db'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import { requireSessionUserId } from '~~/server/utils/session'
import {
  completeAttempt,
  findOwnedAttempt,
  finalizeExpiredAttempts,
  isInProgress,
  isPastSubmitDeadline,
  loadIssuedQuestions,
  timeOutAttempt,
  toActiveAttempt,
  toCompletedAttempt,
  toSubmitTestResult,
  type ActiveTestAttempt,
  type QuestionRecord,
} from '~~/server/utils/test-attempts'

const badSubmission = (statusMessage: string): Error => createError({ statusCode: 400, statusMessage })

// The answers must cover exactly the issued questions: a client can't add known questions or drop
// unanswered ones to change totalQuestions
const assertCoversIssuedQuestions = (attempt: ActiveTestAttempt, answers: ReadonlyArray<AttemptAnswer>): void => {
  const answeredQuestionIds = answers.map((answer) => answer.questionId)
  const issuedQuestionIds = new Set(attempt.questionIds.map((questionId) => questionId.toString()))

  if (new Set(answeredQuestionIds).size !== answeredQuestionIds.length) {
    throw badSubmission('Duplicate question in answers')
  }
  if (answeredQuestionIds.some((questionId) => !issuedQuestionIds.has(questionId))) {
    throw badSubmission('Question is not part of this attempt')
  }
  if (answeredQuestionIds.length !== issuedQuestionIds.size) {
    throw badSubmission('Answers must cover every question of the attempt')
  }
}

const assertOptionsInRange = (
  questions: ReadonlyArray<QuestionRecord>,
  answers: ReadonlyArray<AttemptAnswer>,
): void => {
  const optionCountByQuestionId = new Map(
    questions.map((question) => [question._id.toString(), question.options.length]),
  )
  const hasOutOfRangeOption = answers.some(
    (answer) =>
      answer.selectedOptionIndex !== null &&
      answer.selectedOptionIndex >= (optionCountByQuestionId.get(answer.questionId) ?? 0),
  )
  if (hasOutOfRangeOption) throw badSubmission('Option index out of range')
}

export default defineEventHandler(async (event): Promise<SubmitTestResult> => {
  const userId = await requireSessionUserId(event)
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')
  const { answers } = await parseRequestBody(event, submitTestPayloadSchema)
  const now = new Date()

  await connectToDatabase()
  // A late submit finds its attempt already timed out here and gets that result, whatever the body says
  await finalizeExpiredAttempts(userId, now)

  const attemptRecord = await findOwnedAttempt(attemptId, userId)

  // Idempotent: a double click, an auto-submit racing a manual one or a retry gets the stored result
  if (!isInProgress(attemptRecord)) return toSubmitTestResult(toCompletedAttempt(attemptRecord))

  const attempt = toActiveAttempt(attemptRecord)

  // Late (the deadline passed after finalization ran): the body is ignored, saved answers are graded
  if (isPastSubmitDeadline(attempt, now)) return toSubmitTestResult(await timeOutAttempt(attempt, now))

  assertCoversIssuedQuestions(attempt, answers)

  const questions = await loadIssuedQuestions(attempt.questionIds)
  assertOptionsInRange(questions, answers)

  // Inside the grace period the body still counts (it is the client's auto-submit at 0:00, delayed by the
  // network), but the attempt ran out of time, so it is recorded as a timeout ending at its deadline
  const finishReason = now > attempt.expiresAt ? 'timeout' : 'submitted'
  const completedAttempt = await completeAttempt({ attempt, questions, answers, finishReason, now })
  return toSubmitTestResult(completedAttempt)
})
