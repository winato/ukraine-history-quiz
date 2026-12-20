import type { RequestHandler } from 'msw'
import { getAuthMock } from '~/api/generated/endpoints/auth/auth.msw'
import { getQuestionsMock } from '~/api/generated/endpoints/questions/questions.msw'
import { getTestsMock } from '~/api/generated/endpoints/tests/tests.msw'

/** Default MSW handlers for every contract endpoint, shared by unit tests and the mock preview. */
export const createApiMockHandlers = (): Array<RequestHandler> => [
  ...getQuestionsMock(),
  ...getTestsMock(),
  ...getAuthMock(),
]
