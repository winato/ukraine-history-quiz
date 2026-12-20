import { assertApiDocsEnabled } from '~~/server/utils/api-docs'

// Pinned to a major version: the page is loaded from the CDN at runtime, not bundled
const SCALAR_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1'

// Same origin as the API, so "Try it" requests from the page carry the session cookie
const API_DOCS_PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Ukraine History Quiz API</title>
  </head>
  <body>
    <div id="app"></div>
    <script src="${SCALAR_SCRIPT_URL}"></script>
    <script>
      Scalar.createApiReference('#app', { url: '/_openapi.json' })
    </script>
  </body>
</html>
`

export default defineEventHandler((event): string => {
  assertApiDocsEnabled()
  setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  return API_DOCS_PAGE
})
