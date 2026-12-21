import { describe, expect, it } from 'vitest'
import { registeredUserSchema } from '#shared/contract/auth'
import { guestSessionSchema } from '#shared/contract/guest'
import {
  examAttemptDetailSchema,
  examAttemptListResponseSchema,
  examAttemptSessionSchema,
  examAttemptSummarySchema,
  examVariantListSchema,
} from '#shared/contract/exams'
import {
  mistakesSummarySchema,
  sharedResultSchema,
  shareLinkSchema,
  submitTestResultSchema,
  testAttemptDetailSchema,
  testAttemptListResponseSchema,
  testAttemptSessionSchema,
} from '#shared/contract/tests'
import { getRegisterUserResponseMock } from '~/api/generated/endpoints/auth/auth.msw'
import { getCreateGuestSessionResponseMock } from '~/api/generated/endpoints/guest/guest.msw'
import {
  getGetExamAttemptResponseMock,
  getListExamAttemptsResponseMock,
  getListExamVariantsResponseMock,
  getStartExamAttemptResponseMock,
  getSubmitExamAttemptResponseMock,
} from '~/api/generated/endpoints/exams/exams.msw'
import {
  getGetMistakesSummaryResponseMock,
  getGetSharedResultResponseMock,
  getGetTestAttemptResponseMock,
  getListTestAttemptsResponseMock,
  getShareTestAttemptResponseMock,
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
    ['shareTestAttempt', shareLinkSchema, getShareTestAttemptResponseMock],
    ['getSharedResult', sharedResultSchema, getGetSharedResultResponseMock],
    ['registerUser', registeredUserSchema, getRegisterUserResponseMock],
    ['createGuestSession', guestSessionSchema, getCreateGuestSessionResponseMock],
    ['listExamVariants', examVariantListSchema, getListExamVariantsResponseMock],
    ['startExamAttempt', examAttemptSessionSchema, getStartExamAttemptResponseMock],
    ['listExamAttempts', examAttemptListResponseSchema, getListExamAttemptsResponseMock],
    ['getExamAttempt', examAttemptDetailSchema, getGetExamAttemptResponseMock],
    ['submitExamAttempt', examAttemptSummarySchema, getSubmitExamAttemptResponseMock],
  ] as const)('%s', (_operationId, contractSchema, buildMockResponse) => {
    const parsedMock = contractSchema.safeParse(buildMockResponse())
    expect(parsedMock.error?.issues).toBeUndefined()
  })
})
