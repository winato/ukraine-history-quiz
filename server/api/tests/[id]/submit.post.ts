import {
  submitTestPayloadSchema,
  testAttemptIdParamsSchema,
  type AttemptAnswer,
  type SubmitTestResult,
} from '#shared/contract/tests'
import { parseRequestBody, parseRouterParams } from '~~/server/utils/contract'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import {
  completeAttempt,
  findOwnedAttempt,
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

export default defineAttemptHandler(async (event, { owner, now }): Promise<SubmitTestResult> => {
  const { id: attemptId } = parseRouterParams(event, testAttemptIdParamsSchema, 'Invalid attempt ID')
  const { answers } = await parseRequestBody(event, submitTestPayloadSchema)

  // A late submit finds its attempt already timed out by `defineAttemptHandler` and gets that result,
  // whatever the body says
  const attemptRecord = await findOwnedAttempt(attemptId, owner)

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
}, { allowGuest: true })
