---
paths:
  - "**/*.spec.ts"
  - "tests/unit/**"
  - "vitest.config.ts"
---

# Unit tests (Vitest)

- `tests/unit/setup.ts` sets `globalThis.$fetch` to a real ofetch instance and starts an MSW server with all generated
  handlers; `onUnhandledFrame: 'error'` means an unmocked request fails the test (MSW 3 renamed `onUnhandledRequest`; the
  old name is silently ignored). Override per test: `mockApiServer.use(getListQuestionsMockHandler(data))`. faker is
  seeded per test.
- happy-dom's `Request` can't be cloned with a body, so MSW breaks on POST/PUT/DELETE there. Specs that make real
  requests through the client run with `// @vitest-environment node` and call composables via `app.runWithContext` +
  `effectScope` (see `app/composables/useQuiz.spec.ts`; `tests/unit/composable-runner.ts` has `waitForQuery`).
- Page specs mock `~/composables/useQuiz` (or `useExam`) and stub Nuxt globals with `vi.stubGlobal` (`definePageMeta`,
  `navigateTo`, `$fetch`), and register or stub other components in `mount`. `NuxtLink` is a plain `<a :href>` by
  default (`setup.ts`); use `RouterLinkStub` to check its props. Specs keep literal paths (not `ROUTES`), so a typo in
  `ROUTES` fails them. API errors are built with `buildApiError` from `tests/unit/api-error.ts`.
- Exam tasks for client specs come from `tests/unit/exam-task-fixtures.ts` (one per type, plus `EXAM_IMAGE_STUB`).
- Server handler specs import `tests/unit/server/handler-harness.ts`, call `resetHandlerSpec(questions?)` in
  `beforeEach` and `await import()` the handler. The harness mocks `#auth`, `~~/server/utils/db` and the
  attempt/question models, stops the clock at `NOW` with `USER_ID` signed in, and has `signInAsUser`, `signOut`,
  `withGuestCookie`, `secondsFromNow`, `minutesAgo`, `FAKE_EVENT`. Its `vi.mock` calls apply to the importing spec, so
  don't repeat them there. Under it: `nitro-globals.ts` (stubs `defineEventHandler`, `createError`, `readBody`, …) and
  the in-memory `fake-models.ts` (they understand only the filters/updates the handlers use: extend them with new
  queries). Exam handler specs use `fakeExamAttemptModel` and the real 2026 variant via
  `tests/unit/server/exam-fixtures.ts`. Deadlines are tested against the stopped clock:
  `insertActiveAttempt({ expiresAt: secondsFromNow(-6) })`.
- `#auth` resolves to `tests/unit/stubs/nuxt-auth.ts`, which throws if a spec forgets to mock it. The next-auth handler
  spec (`server/api/auth/[...].spec.ts`) mocks `NuxtAuthHandler` to capture the options and calls `authorize` and the
  callbacks directly. `db.spec.ts` uses `vi.resetModules()` to reset the module-level connection cache.
- Contract tests: generated mocks must parse with the Zod schemas; handler output is checked with `.strict()` schemas to
  catch leaked fields.
- Aliases in `vitest.config.ts` (`#shared`, `#auth`, `~~`, `~`, `@`) mirror Nuxt's; add new ones there too.
- `nuxi typecheck` doesn't cover `tests/`: run `npm run typecheck:tests` too. Test code follows the global style rules.
