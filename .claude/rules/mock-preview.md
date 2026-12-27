---
paths:
  - "app/api/mocks/**"
  - "app/plugins/**"
  - "server/routes/**"
  - "server/utils/api-docs*"
  - "scripts/**"
  - "nuxt.config.ts"
  - ".github/workflows/**"
---

# Mock preview, API docs, PR previews

- `npm run dev:mocks` sets `NUXT_API_MOCKS=true`, read **at build time** in `nuxt.config.ts`: it defines
  `__API_MOCKS_PREVIEW__` (so normal builds tree-shake MSW and faker out) and turns SSR off.
  `app/plugins/api-mocks.client.ts` (`enforce: 'pre'`, before nuxt-auth fetches the session) starts the worker from
  `public/mockServiceWorker.js`. Auth is faked in `app/api/mocks/auth-session.ts` (signed-out state in `sessionStorage`,
  because nuxt-auth reloads the page on sign-in/out).
- `startTestAttempt` (and the exam start) has a hand-written handler in `app/api/mocks/handlers.ts` (fresh deadline, no
  saved answers): generated random dates would break the attempt timer.
- MSW worker URL and post-sign-in/out redirects are built from `app.baseURL` (passed into `startApiMockWorker` /
  `createAuthSessionMockHandlers`), so the preview works under a sub-path.
- `/docs` (Scalar from CDN) and `/_openapi.json`: always on in dev, 404 in builds unless `NUXT_API_DOCS=true`. The page
  HTML is `renderApiDocsPage(specUrl)` in `server/utils/api-docs-page.ts` (no Nitro globals, so tsx scripts can import it).
- **PR previews** (`.github/workflows/pr-preview.yml`): `npm run build:mock-preview` (`nuxt generate` with mocks +
  `scripts/generate-static-api-docs.ts` writing `docs/index.html` and `docs/openapi.json`), built with
  `NUXT_APP_BASE_URL=/<repo>/pr-preview/pr-<n>/` and deployed by `rossjrw/pr-preview-action` to `gh-pages`. A sticky
  comment links the app and docs. The workflow keeps a root `.nojekyll` on `gh-pages` (Jekyll would drop `_nuxt/`).
  Static hosting has no SPA fallback, so reloading dynamic routes 404s. Fork PRs are skipped. The `preview` job is not a
  required check.
