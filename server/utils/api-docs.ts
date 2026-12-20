import { apiError } from '~~/server/utils/api-errors'

/**
 * API docs (`/docs`, `/_openapi.json`) are a development tool: always on in `nuxt dev`,
 * and in a built app only when `NUXT_API_DOCS=true`. Otherwise they answer 404 as if absent.
 */
export const assertApiDocsEnabled = (): void => {
  const { apiDocs: isApiDocsEnabled } = useRuntimeConfig()
  if (import.meta.dev || isApiDocsEnabled === true) return
  throw apiError('NOT_FOUND')
}
