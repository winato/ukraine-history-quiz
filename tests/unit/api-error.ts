import type { ApiErrorCode, ErrorResponse } from '~/api/generated/model'

interface ApiErrorFixture {
  readonly status: number
  readonly data: ErrorResponse
}

/** A rejected generated request as the client sees it: a `FetchError` with the contract's `ErrorResponse` body. */
export const buildApiError = (status: number, code: ApiErrorCode, message = 'Request failed'): ApiErrorFixture => ({
  status,
  data: { statusCode: status, message, data: { code } },
})
