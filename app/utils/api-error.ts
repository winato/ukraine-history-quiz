import type { ApiErrorCode } from '~/api/generated/model'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/**
 * The contract error code of a failed request: generated requests reject with a `FetchError` whose `data` is
 * the `ErrorResponse` body, and the code is its `data.code`. `undefined` for anything else (network errors).
 */
export const getApiErrorCode = (error: unknown): string | undefined => {
  if (!isRecord(error) || !isRecord(error.data) || !isRecord(error.data.data)) return undefined
  const { code } = error.data.data
  return typeof code === 'string' ? code : undefined
}

/** Whether a failed request was rejected with `code`; branch on this, never on the HTTP status. */
export const isApiError = (error: unknown, code: ApiErrorCode): boolean => getApiErrorCode(error) === code
