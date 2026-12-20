import { openApiDocument } from '#shared/contract/openapi'
import { assertApiDocsEnabled } from '~~/server/utils/api-docs'

export default defineEventHandler((): typeof openApiDocument => {
  assertApiDocsEnabled()
  return openApiDocument
})
