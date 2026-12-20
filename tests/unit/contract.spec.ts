import { describe, expect, it } from 'vitest'
import { registeredUserSchema } from '#shared/contract/auth'
import { questionListResponseSchema } from '#shared/contract/questions'
import {
  submitTestResultSchema,
  testAttemptDetailSchema,
  testAttemptListResponseSchema,
} from '#shared/contract/tests'
import { getRegisterUserResponseMock } from '~/api/generated/endpoints/auth/auth.msw'
import { getListQuestionsResponseMock } from '~/api/generated/endpoints/questions/questions.msw'
import {
  getGetTestAttemptResponseMock,
  getListTestAttemptsResponseMock,
  getSubmitTestResponseMock,
} from '~/api/generated/endpoints/tests/tests.msw'

// The generated mocks travel Zod → OpenAPI → orval; parsing them back with the source schemas
// proves the chain loses nothing, and that tests and the mock preview see contract-valid data
describe('generated mocks satisfy the Zod contract', () => {
  it.each([
    ['listQuestions', questionListResponseSchema, getListQuestionsResponseMock],
    ['listTestAttempts', testAttemptListResponseSchema, getListTestAttemptsResponseMock],
    ['submitTest', submitTestResultSchema, getSubmitTestResponseMock],
    ['getTestAttempt', testAttemptDetailSchema, getGetTestAttemptResponseMock],
    ['registerUser', registeredUserSchema, getRegisterUserResponseMock],
  ] as const)('%s', (_operationId, contractSchema, buildMockResponse) => {
    const parsedMock = contractSchema.safeParse(buildMockResponse())
    expect(parsedMock.error?.issues).toBeUndefined()
  })
})
