import { assertApiDocsEnabled } from '~~/server/utils/api-docs'
import { renderApiDocsPage } from '~~/server/utils/api-docs-page'

// Same origin as the API, so "Try it" requests from the page carry the session cookie
const API_DOCS_PAGE = renderApiDocsPage('/_openapi.json')

export default defineEventHandler((event): string => {
  assertApiDocsEnabled()
  setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  return API_DOCS_PAGE
})
