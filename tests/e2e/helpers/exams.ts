import { expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import type { ExamAttemptSession } from '../../../shared/contract/exams'

export const EXAM_VARIANT_2026 = 'nmt-2026-demo'

/** Starts (or resumes) an exam attempt on the variant for the user whose cookies `request` carries. */
export const startExamAttemptViaApi = async (
  request: APIRequestContext,
  variantSlug: string = EXAM_VARIANT_2026,
): Promise<ExamAttemptSession> => {
  const startResponse = await request.post(`/api/exams/${variantSlug}/start`, { data: {} })
  expect(startResponse.ok()).toBe(true)
  return (await startResponse.json()) as ExamAttemptSession
}

/** Starts an exam attempt and submits it with task 1 answered correctly (В in the 2026 key): 1 / 54. */
export const submitExamAttemptViaApi = async (request: APIRequestContext): Promise<string> => {
  const { id: attemptId } = await startExamAttemptViaApi(request)
  const submitResponse = await request.post(`/api/exam-attempts/${attemptId}/submit`, {
    data: { answers: [{ taskNumber: 1, type: 'single', optionIndex: 2 }] },
  })
  expect(submitResponse.ok()).toBe(true)
  return attemptId
}
