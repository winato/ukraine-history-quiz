import type { RequestHandler } from 'msw'
import { getAuthMock } from '~/api/generated/endpoints/auth/auth.msw'
import {
  getStartTestAttemptMockHandler,
  getStartTestAttemptResponseMock,
  getTestsMock,
} from '~/api/generated/endpoints/tests/tests.msw'
import type { TestAttemptSession } from '~/api/generated/model'

const MOCK_QUIZ_DURATION_MILLISECONDS = 600_000

// Generated random dates would give the attempt a deadline in the past or days ahead, and generated saved
// answers point at question ids that aren't in the attempt: a fresh, coherent attempt instead
const buildFreshAttemptSession = (): TestAttemptSession => {
  const now = new Date()
  return getStartTestAttemptResponseMock({
    savedAnswers: [],
    startedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + MOCK_QUIZ_DURATION_MILLISECONDS).toISOString(),
    serverNow: now.toISOString(),
  })
}

/** Default MSW handlers for every contract endpoint, shared by unit tests and the mock preview. */
export const createApiMockHandlers = (): Array<RequestHandler> => [
  // Before the generated handlers: MSW uses the first matching one
  getStartTestAttemptMockHandler(buildFreshAttemptSession),
  ...getTestsMock(),
  ...getAuthMock(),
]
