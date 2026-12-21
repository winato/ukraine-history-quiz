import type { ErrorResponse } from '~/api/generated/model'

const FALLBACK_ERROR_MESSAGE = 'Помилка реєстрації'

const hasServerErrorPayload = (
  fetchError: unknown,
): fetchError is { readonly data: Pick<ErrorResponse, 'message'> } => {
  if (typeof fetchError !== 'object' || fetchError === null || !('data' in fetchError)) {
    return false
  }
  const { data: errorPayload } = fetchError
  return (
    typeof errorPayload === 'object' &&
    errorPayload !== null &&
    'message' in errorPayload &&
    typeof errorPayload.message === 'string'
  )
}

// $fetch errors carry the server's message in `data`, while `message` holds a raw
// "[POST] /api/...: 409" string that is not meant for users
export const extractRegisterErrorMessage = (fetchError: unknown): string => {
  if (hasServerErrorPayload(fetchError)) return fetchError.data.message
  if (fetchError instanceof Error) return fetchError.message
  return FALLBACK_ERROR_MESSAGE
}
