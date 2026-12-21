import type { FetchError, FetchOptions } from 'ofetch'
import type { ErrorResponse } from '~/api/generated/model'

/**
 * Error thrown by every generated request: ofetch rejects non-2xx responses with a `FetchError`
 * whose `data` holds the parsed error body. orval picks this type up for the hooks' `error`.
 */
export type ErrorType<ErrorBody> = FetchError<ErrorBody>

/** Error of our own endpoints: every one of them answers failures with the contract's `ErrorResponse`. */
export type ApiError = ErrorType<ErrorResponse>

// Nitro's typed $fetch infers responses from literal routes; generated URLs are plain strings,
// and the contract type comes from the generated function instead
type ContractFetch = (url: string, options: FetchOptions<'json'>) => Promise<unknown>

const resolveFetch = async (): Promise<ContractFetch> => {
  // During SSR plain $fetch does not forward the incoming request's cookies,
  // so authenticated routes would see no session
  if (import.meta.server) {
    const nuxtApp = tryUseNuxtApp()
    // On the server `runWithContext` returns a promise, although its type doesn't say so
    if (nuxtApp) return (await nuxtApp.runWithContext(useRequestFetch)) as ContractFetch
  }
  return $fetch as ContractFetch
}

/**
 * Mutator for the orval-generated client (`app/api/generated`): runs every request through
 * Nuxt's `$fetch`, which parses JSON, returns `undefined` for 204 and throws `FetchError` otherwise.
 */
export const apiFetcher = async <ResponseBody>(url: string, requestInit: RequestInit): Promise<ResponseBody> => {
  const { method, headers, body, signal } = requestInit
  const fetchClient = await resolveFetch()

  const responseBody = await fetchClient(url, {
    method,
    headers,
    body: body ?? undefined,
    signal,
  })
  return responseBody as ResponseBody
}
