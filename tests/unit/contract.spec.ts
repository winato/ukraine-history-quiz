import { describe, expect, it } from 'vitest'
import { registeredUserSchema } from '#shared/contract/auth'
import { guestSessionSchema } from '#shared/contract/guest'
import {
  mistakesSummarySchema,
  submitTestResultSchema,
  testAttemptDetailSchema,
  testAttemptListResponseSchema,
  testAttemptSessionSchema,
} from '#shared/contract/tests'
import { getRegisterUserResponseMock } from '~/api/generated/endpoints/auth/auth.msw'
import { getCreateGuestSessionResponseMock } from '~/api/generated/endpoints/guest/guest.msw'
import {
  getGetMistakesSummaryResponseMock,
  getGetTestAttemptResponseMock,
  getListTestAttemptsResponseMock,
  getStartTestAttemptResponseMock,
  getSubmitTestResponseMock,
} from '~/api/generated/endpoints/tests/tests.msw'

// The generated mocks travel Zod → OpenAPI → orval; parsing them back with the source schemas
// proves the chain loses nothing, and that tests and the mock preview see contract-valid data
describe('generated mocks satisfy the Zod contract', () => {
  it.each([
    ['startTestAttempt', testAttemptSessionSchema, getStartTestAttemptResponseMock],
    ['listTestAttempts', testAttemptListResponseSchema, getListTestAttemptsResponseMock],
    ['submitTest', submitTestResultSchema, getSubmitTestResponseMock],
    ['getTestAttempt', testAttemptDetailSchema, getGetTestAttemptResponseMock],
    ['getMistakesSummary', mistakesSummarySchema, getGetMistakesSummaryResponseMock],
    ['registerUser', registeredUserSchema, getRegisterUserResponseMock],
    ['createGuestSession', guestSessionSchema, getCreateGuestSessionResponseMock],
  ] as const)('%s', (_operationId, contractSchema, buildMockResponse) => {
    const parsedMock = contractSchema.safeParse(buildMockResponse())
    expect(parsedMock.error?.issues).toBeUndefined()
  })
})
