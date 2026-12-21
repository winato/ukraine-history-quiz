# Ukraine History Quiz — project guide

Quiz app for Ukrainian history (НМТ 2026 questions): users register, take a 10-question timed quiz
(server-enforced attempt with a deadline), see graded results and their history, and can delete attempts. One Nuxt 4 app: Vue frontend
and Nitro API in the same repo and TypeScript program.

Code style (const-only, arrow functions, no loops, `Array<T>`, naming, Vue SFC rules) lives in the
user's global rules, so it isn't repeated here. `app/api/generated/` is exempt from it.

## Stack

| Layer | Tech |
| --- | --- |
| App | Nuxt 4 (`app/` srcDir), Vue 3.5, vue-router 5, TypeScript 6 |
| Server data | `@tanstack/vue-query` (only through generated hooks) |
| API contract | Zod 4 → zod-openapi → `openapi/openapi.json` → orval |
| Backend | Nitro routes in `server/api/`, MongoDB via Mongoose 8 |
| Auth | `@sidebase/nuxt-auth` (authjs provider) + next-auth credentials, JWT sessions |
| Styles | Scoped SCSS per component; tokens in `app/assets/scss/_variables.scss` and mixins (`page-shell`, `page-glow`, `container`, `button-base`, `button-primary`, `focus-ring`, `visually-hidden`, `tone`, `option-tile`, `option-tile-selected`, `alert-error`, `load-error`, `skeleton`, `skeleton-block`, `skeleton-stack`) in `_mixins.scss`, both auto-injected. Use tokens, not hex literals (see "Theme") |
| Tests | Vitest 5 + Vue Test Utils + happy-dom, MSW 3; Playwright for e2e |

Styles are plain SCSS (no Tailwind). Fonts: `@nuxt/fonts` self-hosts Ubuntu (weights in `nuxt.config.ts`), no Google CDN.
Base components: pages use `AppPage` (backdrop, header, `main` in the one 1080px `container`), buttons and button-like links
use `AppButton` (`variant`, `size`, `to`, `isDisabled`), plus `RetryButton` and `OptionLetter`. The score card on both results pages is `AttemptResultSummary`. Don't restyle buttons or set
container widths in pages. Every header is `AppHeader` (the landing page's with `isTransparent`), `$header-height` high whatever is
in it: its content stays on one line. `/exam/take` puts `ExamNav` in a sticky sidebar from
`$breakpoint-sidebar` and in a collapsible row below it; the switch is CSS only, because the page is server-rendered. `tests/unit/setup.ts` registers these globally for specs.

**Theme** (light / dark): `app/assets/css/theme.css` holds every color, gradient and shadow as a custom property, light on `:root`
and dark on `:root.dark`; `_variables.scss` has a Sass alias for each (`$color-surface: var(--color-surface)`), and components
use only the aliases. To add a color: a value in both blocks + an alias (`tests/unit/theme-tokens.spec.ts` fails on a missing one and on
a hardcoded color in a component). Sass color functions can't take these tokens. Filled backgrounds use `$color-*-fill` with
`$color-on-fill` text; `$color-primary` is for links, borders and accents (in dark it is too light for white text).
`$color-image-backing` stays white: exam scans are never recolored.
`@nuxtjs/color-mode` puts the class on `<html>` before the first paint. The choice is in the `uhq-theme` cookie, not localStorage,
so SSR knows it and hydration doesn't flash the system theme. Only `useTheme()` touches `useColorMode`; the UI is `ThemeSwitcher`
(in `AppPage`, the landing header and `AuthCard`), whose menu supports any `role="menuitem*"` item added later.

Use the `-text` shades (`$color-success-text`, …) for small text on tinted backgrounds: base shades fail WCAG AA.

## Commands

```bash
docker compose up -d     # MongoDB 7 on :27017 (container ukraine-quiz-mongo)
NEXTAUTH_SECRET=… docker compose --profile app up -d --build   # + production build of the app on :3000
npm run dev              # app on :3000, needs Mongo
npm run dev:mocks        # app with MSW mocks in the browser, no Mongo, SSR off
npm run seed             # scrape НМТ questions from zno.osvita.ua into Mongo
npm run questions        # list questions in the DB
npm run db:backfill-attempts   # fill fields missing on attempts of old versions; dry run, `-- --apply` writes
npm run api:generate     # contract → openapi.json → app/api/generated (run after any contract change)
npm run typecheck        # nuxi typecheck (app, server, shared; NOT tests/)
npm run typecheck:tests  # tsc over tests/ (unit harness + Playwright), tsconfig.tests.json
npm run lint             # ESLint (@nuxt/eslint) incl. the code style rules; lint:fix to autofix
npm test                 # Vitest unit tests
npm run test:e2e         # Playwright, starts its own dev server on :3001 with DB ukraine-quiz-e2e
```

## Layout

```
shared/contract/        Zod schemas + OpenAPI document: the API's single source of truth
shared/exam-rules.ts    option letters (quiz too), answer slots, max marks; no Zod, so the client can import it
shared/time.ts          time unit constants
openapi/openapi.json    generated spec (committed)
orval.config.ts         client/hooks/mocks generation, incl. mock data rules
app/
  api/fetcher.ts        orval mutator: runs requests through Nuxt $fetch, defines ErrorType
  api/generated/        GENERATED: model/ types, endpoints/<tag>/ request fns + hooks + *.msw.ts
  api/mocks/            MSW handler sets (contract + hand-written next-auth, quiz/exam start) and browser worker
  composables/useQuiz.ts  the only place FE touches API hooks (with useExam.ts): caching policy + cache updates
  composables/attempt-cache.ts  shared by useQuiz/useExam: `historyInfiniteQueryOptions`, `removeDeletedAttempt`,
                        `HISTORY_STALE_TIME_MS`
  composables/useCountdown.ts  deadline-based countdown (recomputed from Date.now(), not decremented)
  composables/useQuizProgress.ts  /quiz/take client state: current question, picked options, answers for submit
  composables/useAttemptSubmit.ts  single submit path (manual, auto at 0:00, retry) with a same-tick guard;
                        generic over the submit call
  composables/useTimedAttempt.ts  take-page lifecycle for quiz and exam: restore saved answers, countdown from
                        `expiresAt - serverNow`, `isLocked`, auto-submit at 0:00, navigate to the result
  composables/useQuizStart.ts  /quiz/take start: guest session + start + mode conflict as one `startState`
                        (`loading | guestLimit | tooManyRequests | noMistakes | conflict | error | ready`)
  composables/useExamStart.ts  exam counterpart of useQuizStart.ts: `loading | unknownVariant | conflict | error | ready`
  composables/useSharedResult.ts  data of the public page /r/[token]: `useAsyncData` instead of vue-query, whose data
                        isn't passed from SSR to the client (link previews need it in the HTML); sets the 404 status
  composables/useDeleteAttemptDialog.ts  state of the delete dialog in `components/AttemptHistorySection` (heading, list,
                        paging, dialog), which /quiz and /exam pass the whole history query and delete mutation;
                        the list itself is `components/AttemptHistoryList` (loading / error / empty / rows / paging)
  composables/useTheme.ts  theme preference (`system | light | dark`), wraps `useColorMode`
  composables/useIsGuest.ts  "nobody is signed in"; false while the session is loading
  composables/useExam.ts  exam counterpart of useQuiz.ts: variants, start, autosave, history, detail, submit, delete
  composables/useExamProgress.ts  /exam/take client state: current task, answers, debounced per-task autosave
  utils/api-error.ts    `isApiError(error, code)` / `getApiErrorCode`: the client branches on `data.code`, never on
                        HTTP status (specs build errors with `buildApiError` from `tests/unit/api-error.ts`)
  utils/exam.ts         pure exam helpers: answer state, sections, letters, `formatPoints`
  utils/format.ts       dates, durations, `pluralize(count, forms)` (Ukrainian plurals); shared by quiz and exam
  utils/routes.ts       `ROUTES` and path helpers (`toQuizResultPath`, `toExamTakePath`, …): no route literals elsewhere
                        in `app/`; specs keep literal paths, so a typo in `ROUTES` fails them
  utils/callback-url.ts  `withCallbackUrl`, `toSafeCallbackPath`: only same-origin callback paths are followed
  utils/mistakes.ts     `toMistakesHint`: why mistakes practice can't be started
  utils/score.ts        `toScoreLevel`: color band of a percentage. Exam code never imports quiz-specific modules
  pages/                file routes: / (landing), /login, /register, /dashboard (mode cards, signed-in home,
                        guests too), /quiz (quiz intro + history),
                        /quiz/take, /quiz/results/[id], /exam (variants + history), /exam/take?variant=,
                        /exam/results/[id], /r/[token] (public shared quiz result)
  components/<Name>/    <Name>.vue + <Name>.types.ts + <Name>.spec.ts (fe-architect skill)
  middleware/auth.ts    named route middleware: unauthenticated → /login
  plugins/              vue-query client; api-mocks (only in mock preview)
server/
  api/                  route handlers (method suffix in filename, e.g. index.post.ts)
  routes/               non-/api routes: /docs (Scalar UI), /_openapi.json, /health (Mongo ping, 503 when down)
  models/               Mongoose models: Question, TestAttempt, ExamAttempt, User
  data/exams/           full НМТ variants (УЦОЯО demos 2023–2026) with answer keys, served from code; server-only
  utils/                db connection cache + duplicate-key check, contract validation, session user id,
                        api-errors (error catalog, `apiError(code)`), attempt-handler (auth + db + finalize wrapper,
                        quiz and exam), attempt-lifecycle (grace, deadline, finish reason, `completeOnce`,
                        `replaceSavedAnswer`, expired lookup; shared), history-page (keyset paging; shared), quiz-attempts (find, complete,
                        finalize), quiz-grading (pure), quiz-mappers (contract mappers), exam-grading (pure НМТ
                        scoring), exam-attempts (exam mappers, completion, finalization), api-docs guard.
                        Exam modules never import quiz ones
  scripts/              tsx CLI scripts: seed, list-questions, sync-indexes, backfill-attempts (logic in `.core.ts`, tested in e2e);
                        `script-db.ts` (`runDbScript`) connects, disconnects and sets the exit code
public/exams/<slug>/    images of the exam tasks (webp), referenced by relative `src` that the client prefixes with app.baseURL
tests/
  unit/                 Vitest setup (MSW server, $fetch), contract spec, stubs for Nuxt virtual modules,
                        composable-runner (run composables in a Nuxt app context, waitForQuery),
                        server/ (in-memory fake models + Nitro global stubs for handler specs)
  e2e/                  Playwright specs, global setup (drops + seeds e2e DB), fixtures, auth helpers
docs/plans/             gitignored: working plans. Real docs go in README / docs/
```

## How a request flows

1. A page calls a composable from `useQuiz.ts` (e.g. `useTestHistory()`, `useStartTestAttempt()`).
2. It wraps an orval hook (`useListTestAttempts`), which calls the generated request function.
3. The request goes through `apiFetcher` → Nuxt `$fetch` (ofetch). Non-2xx throws `FetchError`; the
   error body (`ErrorResponse`) is in `error.data`. During SSR it uses `useRequestFetch` to forward cookies.
4. Nitro route: `requireSessionUserId(event)` (`server/utils/session.ts`, wraps `getServerSession` from
   `#auth`) → 401 if missing. Attempt handlers use
   `defineAttemptHandler((event, { owner, now }) => …, { finalize, allowGuest? })`
   (`server/utils/attempt-handler.ts`), which does session → `connectToDatabase` → `finalize` (quiz routes pass
   `finalizeExpiredAttempts`, exam routes `finalizeExpiredExamAttempts`) first; input validated with
   `parseRequestBody` / `parseRouterParams` (`server/utils/contract.ts`, 400 with
   `message` = first Zod issue, `data.issues` = flattened errors); `connectToDatabase()`; Mongoose query
   (`.lean()`, `.select([...])` when only some fields are read, e.g. `ATTEMPT_SUMMARY_FIELDS` for the list).
   Errors: always `throw apiError('CODE', overrides?)` (`server/utils/api-errors.ts`), never `createError`
   (`api-errors.spec.ts` fails on it): the body carries `data.code` from `API_ERROR_CODES` in
   `shared/contract/common.ts` (in `data` because h3 drops other top-level fields). A new code goes into the
   enum + catalog, then `npm run api:generate`. Unique-index races are caught with `isDuplicateKeyError`
   (`server/utils/db-errors.ts`).
5. The handler maps documents to contract types (`toXxx` mappers in `server/utils/quiz-mappers.ts` /
   `exam-attempts.ts`: `_id` → `id`, `Date` → ISO string, strip `isCorrect` from question options) and returns them.

Query keys come from orval: `['infinite','api','tests']` for the history, `['api','tests', id]` for one attempt.
History is an infinite query (orval `operations.listTestAttempts.query.useInfinite`): `GET /api/tests` returns
`{ items, nextCursor }`, 10 per page (`TEST_HISTORY_PAGE_SIZE`), cursor = last item's `completedAt` + `_id`
(`server/utils/history-cursor.ts`), so deletes/new attempts don't shift pages. `useTestHistory` flattens pages
via `select`; `HistoryLoadMore` triggers `fetchNextPage` from an IntersectionObserver sentinel.
Exam keys: `['api','exams']` (variants, with `activeAttemptId`/`bestScore`), `['infinite','api','exam-attempts']`
(history, same cursor paging), `['api','exam-attempts', id]` (detail); start/submit/delete invalidate variants + history.

## API contract

- Change request/response shapes only in `shared/contract/` (`common.ts`, `questions.ts`, `tests.ts`,
  `auth.ts`); add/modify endpoints in `shared/contract/openapi.ts` with an explicit `operationId`
  (becomes the hook name: `listQuestions` → `useListQuestions`) and a `tags` entry (becomes the folder).
- Then `npm run api:generate` and commit contract + `openapi/` + `app/api/generated/` together.
  CI job `contract` (required on `main`) fails if they differ.
- Never edit `app/api/generated/`. Never add ad-hoc API interfaces in routes or components.
- FE imports types from `~/api/generated/model`; server imports them from `#shared/contract/*`.
- Generated mutations take `{ data }` (body) or `{ id }` (path param) as variables.
- Mongoose models are the DB shape, not derived from the contract: a new persisted field must be
  added to both.
- New tag → add its `get<Tag>Mock()` to `app/api/mocks/handlers.ts` and its response mocks to
  `tests/unit/contract.spec.ts`.
- `override.mock.properties` in `orval.config.ts` matches by property name across all schemas.
- Full walkthrough with examples: README, section "API contract".

## Auth

- `server/api/auth/[...].ts` is the next-auth handler: credentials provider (bcrypt check against
  `User.passwordHash`), JWT session strategy, `user.id` copied into token and session. Custom `redirect`
  callback guards against sidebase sending the literal string `"undefined"` as callbackUrl.
- `/api/auth/register` is ours (in the contract); everything else under `/api/auth/*` is next-auth
  and is not in the contract.
- In handlers, user id: `await requireSessionUserId(event)` (an ObjectId). `session.user.id` is typed by the next-auth
  augmentation in `shared/types/next-auth.d.ts` (also included by `tsconfig.tests.json`). Attempt handlers get an `owner`
  (`{ kind: 'user', userId } | { kind: 'guest', guestId }`, `server/utils/attempt-owner.ts`) and scope every query
  with `ownerFilter(owner)` (`findOwnedAttempt`), so another owner's attempt returns 404 (not 403) and existence isn't leaked.
- Guest mode: `POST /api/guest/session` sets the sealed httpOnly cookie `uhq-guest` (7 days, `server/utils/guest-session.ts`;
  read with `getCookie` + `unsealSession`, because h3 `useSession` writes a cookie on every call), rate limited
  in memory per IP (`server/utils/rate-limit.ts`). Only handlers declared with `defineAttemptHandler(handler, { allowGuest: true })`
  accept guests (start, answers, submit, detail); history and delete are user-only. One completed attempt per guest
  (403 on start). Guest attempts move to the account on register and on the first attempt request that carries
  both a session and the cookie (`claimGuestAttempts`); the cookie is then cleared. Pages: `middleware: 'auth-or-guest'`
  for `/quiz/take` and `/quiz/results/[id]`; login/register pass a sanitised `callbackUrl` (`app/utils/callback-url.ts`).
- Pages: `definePageMeta({ middleware: 'auth' })` for protected pages, `definePageMeta({ auth: false })`
  for public ones (nuxt-auth `globalAppMiddleware` is off).
- A production server needs `AUTH_ORIGIN` (or it throws `AUTH_NO_ORIGIN` on start) plus `NEXTAUTH_URL`,
  `NUXT_NEXTAUTH_SECRET` and `NUXT_MONGODB_URI`. Runtime config is baked at build time: plain `MONGODB_URI` /
  `NEXTAUTH_SECRET` are only read by `nuxt dev` / `nuxt build`, a built server (`.output`, Docker) needs the
  `NUXT_` names. `Dockerfile` is multi-stage, runs as `node`, healthcheck on `/health`.

## Data

- `Question`: text, options `{ text, isCorrect }` (≥2, exactly one correct, validated in the schema),
  category, difficulty (from `DIFFICULTIES` in the contract).
- `TestAttempt`: exactly one of userId / guestId (pre-validate), `status` (`in_progress` | `completed`), `finishReason` (`submitted` | `timeout`),
  `questionIds` (issued set, display order), `startedAt`, `expiresAt` (set once, never extended), answers
  `{ questionId, selectedOptionIndex: number | null, isCorrect? }`, and on completion score, totalQuestions,
  completedAt (required once `completed`). Percentage isn't stored; it's computed in mappers. `TestAttemptRecord` is a
  union on `status` (`ActiveTestAttempt | CompletedTestAttempt`); narrow it with `isInProgress`. Attempts saved by old
  versions are completed with `npm run db:backfill-attempts` (dry run; `-- --apply` writes), which must run before
  deploying: the code has no fallbacks. Only `startedAt` / `expiresAt` may still be missing on those.
  A TTL index removes unclaimed guest attempts 7 days after `startedAt`. Index changes on existing DBs:
  `npm run db:sync-indexes`.
- Attempt lifecycle: `POST /api/tests/start` (one active attempt per user, partial unique index; resumes it) →
  `PUT /api/tests/{id}/answers` (autosave, atomic pipeline update) → `POST /api/tests/{id}/submit`.
  Duration = `runtimeConfig.quizDurationSeconds` (`NUXT_QUIZ_DURATION_SECONDS`, default 600),
  `SUBMIT_GRACE_SECONDS = 5`. The client counts `expiresAt - serverNow` down from receipt (`AttemptTimer` in the
  header), so it reaches 0:00 just after the server deadline; at 0:00 `/quiz/take` locks and auto-submits the
  snapshot (`null` gaps), which lands in the grace period: graded from the body, recorded as `timeout`
  (a submit after `expiresAt` is always `timeout`). Manual submits still need every question answered. No cron: `finalizeExpiredAttempts(owner, now)` grades expired attempts from saved
  answers at the start of every attempt handler. Completion is one conditional `findOneAndUpdate` on
  `status: 'in_progress'` (`completeOnce` in `attempt-lifecycle.ts`), so concurrent submits grade once; a late
  submit ignores its body.
- Sharing (quiz only, users only): `POST` / `DELETE /api/tests/{id}/share` set / unset `shareToken` on the completed
  attempt (so deleting it kills the link; a new share gets a new token). `GET /api/shared-results/{token}` is public
  and returns `SharedResult` only (score, date, answer review): never add anything that identifies the owner or the attempt. UI: `components/ShareResult`.
- `User`: email (unique, lowercased), passwordHash.
- **Exam** (full НМТ, 30 tasks, 54 points; `exam` in code, never `tests`): variants live in `server/data/exams`
  (not in Mongo; a key fix ships in a PR), only `server/` imports them. `ExamAttempt`: userId (users only),
  `variantSlug`, status, finishReason, startedAt, expiresAt, answers `{ taskNumber, type, optionIndex |
  optionIndexes | eventIndexes | markedOptionIndexes, points? }`, score, maxScore, completedAt. One active exam
  per user (partial unique index), independent of the quiz. Same lifecycle as the quiz (deadline from
  `runtimeConfig.examDurationSeconds`, `NUXT_EXAM_DURATION_SECONDS`, default 3600; 5 s grace; lazy
  `finalizeExpiredExamAttempts` as the handler's `finalize`; one conditional completion), but blanks are allowed
  on manual submit, and start on another variant is 409 unless `finishActiveAttempt`. Grading stores points per task
  (every task gets a record, blanks without an answer field), so results survive key fixes. Scoring
  (`exam-grading.ts`): single 1; matching 1 per pair; ordering 3 whole / 2 first+last / 1 first or last; multiple
  1 per correct mark (max 3 marks). The answer union exists twice in the contract (`ExamAnswer`, `SavedExamAnswer`)
  to avoid zod-openapi `*Output` duplicates.
- Grading is server-side only (`gradeAnswers`, over the issued questions; missing/`null` = incorrect).
  `GET /api/tests/{id}` answers 409 for an in-progress attempt, since the detail has `correctOptionIndex`.
- `connectToDatabase()` caches the connection at module level (survives HMR). Call it in every handler
  (attempt handlers get it from `defineAttemptHandler`).
- Models use the `mongoose.models.X ?? mongoose.model(...)` guard against re-registration in dev.
- Models import the contract with **relative paths**: tsx scripts (seed, e2e global setup) don't
  resolve Nuxt aliases like `#shared` or `~~`.

## Testing

**Unit (Vitest)**, `app/**`, `server/**`, `tests/unit/**` `*.spec.ts`:
- `tests/unit/setup.ts` sets `globalThis.$fetch` to a real ofetch instance and starts an MSW server
  with all generated handlers; `onUnhandledFrame: 'error'` means an unmocked request fails the test.
  Override per test: `mockApiServer.use(getListQuestionsMockHandler(data))`. faker is seeded per test.
- happy-dom's `Request` can't be cloned with a body, so MSW breaks on POST/DELETE there. Specs that make
  real requests through the client run with `// @vitest-environment node` and call composables via
  `app.runWithContext` + `effectScope` (see `app/composables/useQuiz.spec.ts`).
- Page specs mock `~/composables/useQuiz` and stub Nuxt globals with `vi.stubGlobal`
  (`definePageMeta`, `navigateTo`, `$fetch`), and register or stub other components in `mount`. `NuxtLink` is a plain
  `<a :href>` by default (`setup.ts`); use `RouterLinkStub` to check its props.
- Exam tasks for client specs come from `tests/unit/exam-task-fixtures.ts` (one per type, plus `EXAM_IMAGE_STUB`).
- Server handler specs import `tests/unit/server/handler-harness.ts`, call `resetHandlerSpec(questions?)` in `beforeEach`
  and `await import()` the handler. The harness mocks `#auth`, `~~/server/utils/db` and the attempt/question models, stops
  the clock at `NOW` with `USER_ID` signed in, and has `signOut`, `withGuestCookie`, `secondsFromNow`, `FAKE_EVENT`.
  Its `vi.mock` calls apply to the importing spec, so don't repeat them there. Under it: `nitro-globals.ts` (stubs
  `defineEventHandler`, `createError`, `readBody`, …) and the in-memory `fake-models.ts` (they understand only the
  filters/updates the handlers use: extend them with new queries).
  Exam handler specs use `fakeExamAttemptModel` and the real 2026 variant via `tests/unit/server/exam-fixtures.ts`.
  Deadlines are tested against the stopped clock: `insertActiveAttempt({ expiresAt: secondsFromNow(-6) })`.
  `#auth` resolves to `tests/unit/stubs/nuxt-auth.ts`, which throws if a spec forgets to mock it.
  The next-auth handler spec (`server/api/auth/[...].spec.ts`) mocks `NuxtAuthHandler` to capture the options
  and calls `authorize` and the callbacks directly. `db.spec.ts` uses `vi.resetModules()` to reset the
  module-level connection cache.
- Contract tests: generated mocks must parse with the Zod schemas; handler output is checked with
  `.strict()` schemas to catch leaked fields.
- Aliases in `vitest.config.ts` (`#shared`, `#auth`, `~~`, `~`, `@`) mirror Nuxt's; add new ones there too.

**E2E (Playwright)**, `tests/e2e/`:
- Own dev server on :3001 (`NUXT_IGNORE_LOCK=1`, so it runs next to `npm run dev`), DB `ukraine-quiz-e2e`.
- `global-setup.ts` drops the e2e DB and inserts `fixtures/questions.ts`.
- Attempts last `E2E_QUIZ_DURATION_SECONDS` = 15 s (`e2e.config.ts`, passed as `NUXT_QUIZ_DURATION_SECONDS`), so
  specs that answer all 10 questions set `test.use({ launchOptions: { slowMo: 0 } })`. A reused local server
  started without it has 600 s attempts; `attempt-timeout.spec.ts` then skips. Use `helpers/attempts.ts` to
  start/submit attempts through the API. Exam attempts last `E2E_EXAM_DURATION_SECONDS` = 45 s
  (`NUXT_EXAM_DURATION_SECONDS`).
- Use `gotoHydrated` before interacting with forms (pre-hydration submits are native).
  Use `registerViaApi` for setup, `createTestCredentials` for unique emails, `helpers/quiz.ts` to answer questions in the UI.
- Locally slowed down (`slowMo: 500`); run with `CI=1` for full speed.

## Mock preview and API docs

- `npm run dev:mocks` sets `NUXT_API_MOCKS=true`, read **at build time** in `nuxt.config.ts`: it
  defines `__API_MOCKS_PREVIEW__` (so normal builds tree-shake MSW and faker out) and turns SSR off.
  `app/plugins/api-mocks.client.ts` (`enforce: 'pre'`, before nuxt-auth fetches the session) starts the
  worker from `public/mockServiceWorker.js`. Auth is faked in `app/api/mocks/auth-session.ts`
  (signed-out state in `sessionStorage`, because nuxt-auth reloads the page on sign-in/out).
- `startTestAttempt` has a hand-written handler in `app/api/mocks/handlers.ts` (fresh deadline, no saved
  answers): generated random dates would break the attempt timer.
- MSW worker URL and post-sign-in/out redirects are built from `app.baseURL` (passed into
  `startApiMockWorker` / `createAuthSessionMockHandlers`), so the preview works under a sub-path.
- `/docs` (Scalar from CDN) and `/_openapi.json`: always on in dev, 404 in builds unless `NUXT_API_DOCS=true`.
  The page HTML is `renderApiDocsPage(specUrl)` in `server/utils/api-docs-page.ts` (no Nitro globals,
  so tsx scripts can import it).
- **PR previews** (`.github/workflows/pr-preview.yml`): `npm run build:mock-preview` (`nuxt generate`
  with mocks + `scripts/generate-static-api-docs.ts` writing `docs/index.html` and `docs/openapi.json`),
  built with `NUXT_APP_BASE_URL=/<repo>/pr-preview/pr-<n>/` and deployed by `rossjrw/pr-preview-action`
  to `gh-pages`. A sticky comment links the app and docs. The workflow keeps a root `.nojekyll` on
  `gh-pages` (Jekyll would drop `_nuxt/`). Static hosting has no SPA fallback, so reloading dynamic
  routes 404s. Fork PRs are skipped. The `preview` job is not a required check.

## Workflow

- Tickets: "start ticket <issue>" → `start-ticket` skill (branch `<prefix>/<N>-<slug>`, assign, board
  "In progress", plan in `docs/plans/`, stops at "Implement the ticket?"). "create PR" / "submit MR" →
  `create-pr` (assignee `@me`, `automerge`, `Closes #N`, board "In review"). Board status is set by
  `.claude/scripts/ticket-status.sh <N> "<Status>"` on the Projects v2 board linked to the repo
  (gh token needs the `project` scope).
- New work: `branch-creator` skill (branch from fresh `origin/main`). PRs: `create-pr` skill.
  PRs get the `automerge` label by default and squash-merge once required checks pass:
  `typecheck`, `unit`, `e2e`, `contract`. CI also runs `lint` (job `lint`; `typecheck` runs `typecheck:tests` too).
- Commands `/seed-db` and `/list-questions` in `.claude/commands/`.

## Skills

Project skills live in `.claude/skills/`. Our own: `start-ticket`, `branch-creator`, `create-pr`,
`fe-architect`, `scss-order`, `product-manager`. Vendored (pinned in `skills-lock.json`, don't edit; override here
instead): `vue`, `vite`, `pinia`, `antfu-simplify`, `antfu-review`, `antfu-repo-security`
(antfu/skills), `backend-patterns` (affaan-m/ECC). Also vendored, outside the lock: `playwright-cli`.

**Precedence when skills disagree:** this file → user's global rules (code style) → our skills →
vendored skills. Vendored examples are generic: use them for API knowledge, never for style or layout.

| Task | Skill | Project overrides |
| --- | --- | --- |
| PRD, user stories, task backlog | `product-manager` | Write `prd.md` / `task-backlog.md` to `docs/plans/`. The stack is fixed (Stack section above): use it for PRD Section 6 instead of placeholders. Backend/frontend tasks follow the `be-dev` / `fe-dev` split |
| Start a GitHub issue | `start-ticket` | — |
| New branch | `branch-creator` | — |
| Open a PR | `create-pr` | Attach `playwright-cli` screenshots (`gh pr create --attach`) only for visible UI changes |
| Vue component | `fe-architect` (structure) + `vue` (API reference) | `vue` examples put `<script>` first and use `console.log`: follow `fe-architect` order (template → script → style) and global rules. Props and emits are declared only in `.types.ts` and imported into the `.vue` file: this overrides the inline props example in the global rules. `shallowRef` advice is fine |
| Any SCSS | `scss-order` | — |
| Unit tests | Testing section below | — |
| E2E tests, browser checks | `playwright-cli` | Run suites with `PLAYWRIGHT_HTML_OPEN=never npm run test:e2e` (not bare `npx playwright test`: the npm script/config sets the :3001 server and e2e DB). For manual checks open `http://localhost:3000` (`npm run dev`, needs Mongo) or use `npm run dev:mocks` (no Mongo). Generated test code must use `gotoHydrated`, `registerViaApi`, `helpers/attempts.ts` |
| Server route, DB query | `backend-patterns` | Generic Express/Next.js examples: follow "How a request flows" and "Data" above (Nitro handlers, contract validation, `connectToDatabase`, `findOwnedAttempt`). No repository/service layers, Redis or job queues unless asked |
| Build config | `vite` | No `vite.config.ts`: Vite options go under `vite:` in `nuxt.config.ts`; test config is `vitest.config.ts`. Nuxt ships Vite 8 (Rolldown), so its Vite 8 notes apply |
| Shared state | `pinia` | Not installed yet. Server data stays in vue-query via `useQuiz.ts`; only add `@pinia/nuxt` + a store for real cross-route client state |
| Simplify a diff | `antfu-simplify` (preferred over built-in `/simplify`) | Its "run checks" = `npm run typecheck` + `npm run typecheck:tests` + `npm run lint` + `npm test`. Keeps global style rules |
| Review own branch | built-in `/code-review` | — |
| Review someone else's PR / PR queue | `antfu-review`, only when asked by name | It assumes a human merges after `bot:reviewed`, but our PRs automerge: remove the `automerge` label before pushing fixes, unless the user says otherwise. `antfu-query`/`simple-english` it mentions aren't installed: ask via the question tool |
| Repo/Actions security audit | `antfu-repo-security` | Read-only until confirmed. Workflows: `ci.yml`, `automerge.yml`, `pr-preview.yml` (writes to `gh-pages`) |

## Agents

Project subagents live in `.claude/agents/`. Each owns a slice of the repo and reports back instead of
crossing it. Use them for multi-layer features, not for small edits.

| Agent | Owns | Preloaded skills |
| --- | --- | --- |
| `be-dev` | `shared/contract/`, `npm run api:generate`, `server/`, tag registration in `app/api/mocks/handlers.ts` | `backend-patterns` |
| `fe-dev` | rest of `app/` except `api/generated/` (incl. `fetcher.ts`, `mocks/`, `app.vue`) | `fe-architect`, `vue`, `scss-order` |
| `unit-tester` | `*.spec.ts`, `tests/unit/` (no production code) | — |
| `e2e-tester` | `tests/e2e/`, browser checks (no production code) | `playwright-cli` |
| `reviewer` | read-only review against the rules above | — |

`be-dev` doesn't edit specs: spec failures caused by its change (contract mocks, fake models) go to `unit-tester`
in its report. `reviewer` is read-only by instruction only (it has Bash).

Feature order: `be-dev` → `fe-dev` (in parallel with server specs by `unit-tester`) → `unit-tester` →
`e2e-tester` → `reviewer` → `create-pr`.

## Gotchas

- `ReturnType<typeof useGeneratedHook>` loses the data type (generic → `unknown`); use an instantiation
  expression and pass the same generic explicitly: `useListQuestions<ListQuestionsQueryResult>(...)`.
- Don't pass a response generic to `$fetch` for API calls; use the generated functions.
- MSW 3 renamed `onUnhandledRequest` to `onUnhandledFrame`; the old name is silently ignored.
- `nuxi typecheck` doesn't cover `tests/`: that's `npm run typecheck:tests`.
- Page titles: `definePageMeta({ title })`, `app.vue` adds the site name (`PageMeta` augmented in `app/types/`).
- `tests/e2e/accessibility.spec.ts` runs axe (WCAG 2.1 A/AA) on every page, each state in both themes: a new page or state goes there too.
- `server/api/auth/[...].ts` still has its own Zod credentials schema (`z.string().email()`); it's not
  part of the contract because next-auth owns that endpoint.
