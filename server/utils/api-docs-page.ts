// Pinned to a major version: the page is loaded from the CDN at runtime, not bundled
const SCALAR_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1'

/**
 * HTML of the Scalar API reference for the OpenAPI document at `specUrl`.
 * Used by the `/docs` server route and written as a static page into PR mock previews.
 * No Nitro globals here: `scripts/generate-static-api-docs.ts` imports it from tsx.
 */
export const renderApiDocsPage = (specUrl: string): string => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Ukraine History Quiz API</title>
  </head>
  <body>
    <!-- Not id="api-reference": Scalar's standalone script auto-mounts a second, empty instance there -->
    <div id="app"></div>
    <script src="${SCALAR_SCRIPT_URL}"></script>
    <script>
      Scalar.createApiReference('#app', { url: ${JSON.stringify(specUrl)} })
    </script>
  </body>
</html>
`
