import { expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

export interface AttemptSession {
  readonly id: string
  readonly questions: ReadonlyArray<{ readonly id: string }>
  readonly startedAt: string
  readonly expiresAt: string
  readonly serverNow: string
}

/** Starts (or resumes) an attempt for the user whose cookies `request` carries. */
export const startAttemptViaApi = async (request: APIRequestContext): Promise<AttemptSession> => {
  const startResponse = await request.post('/api/tests/start')
  expect(startResponse.ok()).toBe(true)
  return (await startResponse.json()) as AttemptSession
}

/** Starts an attempt and submits option А for every question (the correct one in the fixtures). */
export const submitAttemptViaApi = async (request: APIRequestContext): Promise<string> => {
  const { id: attemptId, questions } = await startAttemptViaApi(request)
  const submitResponse = await request.post(`/api/tests/${attemptId}/submit`, {
    data: { answers: questions.map((question) => ({ questionId: question.id, selectedOptionIndex: 0 })) },
  })
  expect(submitResponse.ok()).toBe(true)
  return attemptId
}
