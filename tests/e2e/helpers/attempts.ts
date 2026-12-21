import { expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import type { AttemptMode, TestAttemptSession } from '../../../shared/contract/tests'

export interface SubmittedAttempt {
  readonly attemptId: string
  readonly questionIds: ReadonlyArray<string>
}

// Option А is the correct one in the fixtures, Б is always wrong
const CORRECT_OPTION_INDEX = 0
const WRONG_OPTION_INDEX = 1

/**
 * Starts an attempt for the user whose cookies `request` carries. Without `mode` it resumes the active attempt
 * whatever its mode (or starts a random one); with it, an active attempt in another mode fails the call.
 */
export const startAttemptViaApi = async (
  request: APIRequestContext,
  mode?: AttemptMode,
): Promise<TestAttemptSession> => {
  const startResponse = await request.post('/api/tests/start', { data: mode === undefined ? {} : { mode } })
  expect(startResponse.ok()).toBe(true)
  return (await startResponse.json()) as TestAttemptSession
}

/** Saves option А for every question without submitting, so /quiz/take opens with all of them answered. */
export const saveAllAnswersViaApi = async (
  request: APIRequestContext,
  { id: attemptId, questions }: TestAttemptSession,
): Promise<void> => {
  const saveResponses = await Promise.all(
    questions.map((question) =>
      request.put(`/api/tests/${attemptId}/answers`, {
        data: { questionId: question.id, selectedOptionIndex: CORRECT_OPTION_INDEX },
      }),
    ),
  )
  expect(saveResponses.every((saveResponse) => saveResponse.ok())).toBe(true)
}

/** Submits the attempt, answering the first `wrongAnswerCount` questions wrong and the rest correctly. */
export const submitSessionViaApi = async (
  request: APIRequestContext,
  { id: attemptId, questions }: TestAttemptSession,
  wrongAnswerCount = 0,
): Promise<SubmittedAttempt> => {
  const submitResponse = await request.post(`/api/tests/${attemptId}/submit`, {
    data: {
      answers: questions.map((question, questionIndex) => ({
        questionId: question.id,
        selectedOptionIndex: questionIndex < wrongAnswerCount ? WRONG_OPTION_INDEX : CORRECT_OPTION_INDEX,
      })),
    },
  })
  expect(submitResponse.ok()).toBe(true)
  return { attemptId, questionIds: questions.map((question) => question.id) }
}

/** Starts an attempt and submits option А for every question (the correct one in the fixtures). */
export const submitAttemptViaApi = async (request: APIRequestContext): Promise<string> => {
  const { attemptId } = await submitSessionViaApi(request, await startAttemptViaApi(request))
  return attemptId
}

/** Starts a random attempt and answers its first `wrongAnswerCount` questions wrong; returns their ids. */
export const submitAttemptWithMistakesViaApi = async (
  request: APIRequestContext,
  wrongAnswerCount: number,
): Promise<ReadonlyArray<string>> => {
  const { questionIds } = await submitSessionViaApi(request, await startAttemptViaApi(request), wrongAnswerCount)
  return questionIds.slice(0, wrongAnswerCount)
}
