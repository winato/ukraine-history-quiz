---
paths:
  - "tests/e2e/**"
  - "playwright.config.ts"
---

# E2E tests (Playwright)

- Run with `PLAYWRIGHT_HTML_OPEN=never npm run test:e2e` (`CI=1` for full speed), never bare `npx playwright test`:
  the npm script and config start their own dev server on :3001 (`NUXT_IGNORE_LOCK=1`, so it runs next to
  `npm run dev`) with DB `ukraine-quiz-e2e`. Mongo must be up (`docker compose up -d`).
- `global-setup.ts` drops the e2e DB and inserts `fixtures/questions.ts`.
- Quiz attempts last `E2E_QUIZ_DURATION_SECONDS` = 15 s (`e2e.config.ts`, passed as `NUXT_QUIZ_DURATION_SECONDS`), so
  specs that answer all 10 questions set `test.use({ launchOptions: { slowMo: 0 } })`. A reused local server started
  without it has 600 s attempts; `attempt-timeout.spec.ts` then skips. Exam attempts last `E2E_EXAM_DURATION_SECONDS` =
  45 s (`NUXT_EXAM_DURATION_SECONDS`).
- Setup through the API: `registerViaApi`, `createTestCredentials` for unique emails, `helpers/attempts.ts` to
  start/submit attempts; `helpers/quiz.ts` answers questions in the UI.
- `gotoHydrated` before interacting with forms (pre-hydration submits are native).
- Role/label locators over CSS selectors; no fixed `waitForTimeout`.
- `accessibility.spec.ts` runs axe (WCAG 2.1 A/AA) on every page, each state in both themes: a new page or state goes
  there too.
- Locally slowed down (`slowMo: 500`).
