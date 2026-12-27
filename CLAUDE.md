# Ukraine History Quiz — project guide

Quiz app for Ukrainian history (НМТ 2026 questions): users register, take a 10-question timed quiz
(server-enforced attempt with a deadline), see graded results and their history, and can delete attempts. One Nuxt 4 app: Vue frontend
and Nitro API in the same repo and TypeScript program.

Code style (const-only, arrow functions, no loops, `Array<T>`, naming, Vue SFC rules) lives in
`.claude/rules/code-style.md` and is enforced in part by ESLint. It is part of the repo, so every contributor gets the
same rules; personal global instructions don't override it. `app/api/generated/` is exempt from it.

## Stack

| Layer | Tech |
| --- | --- |
| App | Nuxt 4 (`app/` srcDir), Vue 3.5, vue-router 5, TypeScript 6 |
| Server data | `@tanstack/vue-query` (only through generated hooks) |
| API contract | Zod 4 → zod-openapi → `openapi/openapi.json` → orval |
| Backend | Nitro routes in `server/api/`, MongoDB via Mongoose 8 |
| Auth | `@sidebase/nuxt-auth` (authjs provider) + next-auth credentials, JWT sessions |
| Styles | Scoped SCSS, tokens in `_variables.scss` + mixins in `_mixins.scss` (auto-injected), light/dark theme via CSS custom properties |
| Tests | Vitest 5 + Vue Test Utils + happy-dom, MSW 3; Playwright for e2e |

## Commands

Needs Node 24 (`.nvmrc`), npm (`npm ci`, no other package manager), Docker, `jq` (the hooks) and `gh` with the
`project` scope.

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

## Path-scoped rules

Detailed rules live in `.claude/rules/` and load automatically when a matching file is read or edited. Before planning
a change in an area you haven't opened yet, read its rule file.

| File | Loads for | Covers |
| --- | --- | --- |
| `code-style.md` | `**/*.{ts,vue,js,mjs}` | code style: const, arrow functions, no loops or mutation, types, naming, comments, imports, Vue SFC, state |
| `frontend.md` | `app/**` | base components, mixins, theme tokens, how the client talks to the API, query keys, pages and routes |
| `api-contract.md` | `shared/contract/**`, `app/api/**`, `openapi/**`, `orval.config.ts`, `server/api/**` | contract-first workflow, generation, mocks for new tags |
| `server.md` | `server/**`, `shared/**` | handler pattern, errors, auth and guests, data models, attempt lifecycle, exam, sharing, prod config |
| `unit-tests.md` | `**/*.spec.ts`, `tests/unit/**` | MSW setup, node vs happy-dom, page specs, handler harness, fake models |
| `e2e-tests.md` | `tests/e2e/**` | how to run, durations, API setup helpers, axe coverage |
| `mock-preview.md` | `app/api/mocks/**`, `app/plugins/**`, `server/routes/**`, `nuxt.config.ts`, workflows | `dev:mocks`, API docs, PR previews |

Hard guarantees are in `.claude/settings.json`, not in prose: edits to `app/api/generated/**` and `openapi/**` are denied
(regenerate with `npm run api:generate`), every edited `.ts`/`.vue` file is linted by a hook, and a contract edit
triggers a reminder to regenerate.

## Workflow

- Tickets, three skills chained by gates: "start ticket <issue>" → `start-ticket` (branch `<prefix>/<N>-<slug>`,
  assign, board "In progress", plan in `docs/plans/`) → gate **Implement** → `implement-ticket` (code, tests, checks,
  self-review) → gate **Create PR** → `create-pr` (assignee `@me`, `automerge`, `Closes #N`, board "In review") →
  gate **Done / Watch CI**. Each skill also runs on its own when asked ("create PR", "реализуй тикет"). Board status is set by
  `.claude/scripts/ticket-status.sh <N> "<Status>"` on the Projects v2 board linked to the repo
  (gh token needs the `project` scope).
- New work: `branch-creator` skill (branch from fresh `origin/main`). PRs: `create-pr` skill.
  PRs get the `automerge` label by default and squash-merge once required checks pass:
  `typecheck`, `lint`, `unit`, `e2e`, `contract` (`typecheck` runs `typecheck:tests` too).
- Commands `/seed-db` and `/list-questions` in `.claude/commands/`.
- **Gates.** A step that waits for the user's go-ahead asks with `AskUserQuestion`, header `Next step`: 2–4
  options, the recommended one first with "(Recommended)", each option's description saying what happens next.
  The answer comes back in the same turn: carry on with it, don't end the turn and wait for a typed reply.
  "Other" (free text) always exists, so don't add an option for it. Where `AskUserQuestion` isn't available
  (`claude -p`), end the turn with the gate as one bold question instead. The Stop hook
  `.claude/hooks/require-gate.sh` blocks a stop once if `implement-ticket` ran and no gate or `create-pr` followed.

## Skills

Project skills live in `.claude/skills/`. Our own: `start-ticket`, `implement-ticket`, `branch-creator`, `create-pr`,
`fe-architect`, `scss-order`, `product-manager`. Vendored (pinned in `skills-lock.json`, don't edit; override here
instead): `vue`, `vite`, `pinia`, `antfu-simplify`, `antfu-review`, `antfu-repo-security`
(antfu/skills), `backend-patterns` (affaan-m/ECC). Also vendored, outside the lock: `playwright-cli`.

**Precedence when skills disagree:** this file → `.claude/rules/code-style.md` → our skills →
vendored skills. Vendored examples are generic: use them for API knowledge, never for style or layout.
Personal instructions, memory, user-level skills and plugins (`~/.claude/`) come last and never override the repo:
two contributors must get the same code. For tasks in the table below use only the skill named there (e.g. no
`frontend-design` for Vue components: that is `fe-architect`). A personal rule that changes the code belongs in this repo.

| Task | Skill | Project overrides |
| --- | --- | --- |
| PRD, user stories, task backlog | `product-manager` | Write `prd.md` / `task-backlog.md` to `docs/plans/`. The stack is fixed (Stack section): use it for PRD Section 6 instead of placeholders. Backend/frontend tasks follow the `be-dev` / `fe-dev` split |
| Start a GitHub issue | `start-ticket` | — |
| Implement a planned ticket | `implement-ticket` | Agent mode only when the user picks it at the gate |
| New branch | `branch-creator` | — |
| Open a PR | `create-pr` | Attach `playwright-cli` screenshots (`gh pr create --attach`) only for visible UI changes |
| Vue component | `fe-architect` (structure) + `vue` (API reference) | `vue` examples put `<script>` first and use `console.log`: follow `fe-architect` order (template → script → style) and `code-style.md`. Props and emits are declared only in `.types.ts` and imported into the `.vue` file. `shallowRef` advice is fine |
| Any SCSS | `scss-order` | — |
| Unit tests | `.claude/rules/unit-tests.md` | — |
| E2E tests, browser checks | `playwright-cli` | Run suites with `PLAYWRIGHT_HTML_OPEN=never npm run test:e2e` (not bare `npx playwright test`: the npm script/config sets the :3001 server and e2e DB). For manual checks open `http://localhost:3000` (`npm run dev`, needs Mongo) or use `npm run dev:mocks` (no Mongo). Generated test code must use `gotoHydrated`, `registerViaApi`, `helpers/attempts.ts` |
| Server route, DB query | `backend-patterns` | Generic Express/Next.js examples: follow `.claude/rules/server.md` (Nitro handlers, contract validation, `connectToDatabase`, `findOwnedAttempt`). No repository/service layers, Redis or job queues unless asked |
| Build config | `vite` | No `vite.config.ts`: Vite options go under `vite:` in `nuxt.config.ts`; test config is `vitest.config.ts`. Nuxt ships Vite 8 (Rolldown), so its Vite 8 notes apply |
| Shared state | `pinia` | Not installed yet. Server data stays in vue-query via `useQuiz.ts`; only add `@pinia/nuxt` + a store for real cross-route client state |
| Simplify a diff | `antfu-simplify` (preferred over built-in `/simplify`) | Its "run checks" = `npm run typecheck` + `npm run typecheck:tests` + `npm run lint` + `npm test`. Keeps `code-style.md` |
| Review own branch | built-in `/code-review` | — |
| Review someone else's PR / PR queue | `antfu-review`, only when asked by name | It assumes a human merges after `bot:reviewed`, but our PRs automerge: remove the `automerge` label before pushing fixes, unless the user says otherwise. `antfu-query`/`simple-english` it mentions aren't installed: ask via the question tool |
| Repo/Actions security audit | `antfu-repo-security` | Read-only until confirmed. Workflows: `ci.yml`, `automerge.yml`, `pr-preview.yml` (writes to `gh-pages`) |

## Agents

Project subagents live in `.claude/agents/`. Each owns a slice of the repo and reports back instead of
crossing it. Spawn them only when the user asks for agents (each run costs a lot): otherwise work inline, self-review
included. When asked, use them for multi-layer features, not for small edits.

| Agent | Owns | Preloaded skills |
| --- | --- | --- |
| `be-dev` | `shared/`, `npm run api:generate`, `server/`, tag registration in `app/api/mocks/handlers.ts` | `backend-patterns` |
| `fe-dev` | rest of `app/` except `api/generated/` (incl. `fetcher.ts`, `mocks/`, `app.vue`) | `fe-architect`, `vue`, `scss-order` |
| `unit-tester` | `*.spec.ts`, `tests/unit/` (no production code) | — |
| `e2e-tester` | `tests/e2e/`, browser checks (no production code) | `playwright-cli` |
| `reviewer` | read-only review against CLAUDE.md and `.claude/rules/` | — |

`be-dev` doesn't edit specs: spec failures caused by its change (contract mocks, fake models) go to `unit-tester`
in its report. `reviewer` has no edit tools, and its own hook (`.claude/hooks/readonly-bash.sh`) blocks Bash commands that change
the repo, the DB or GitHub.

Feature order: `be-dev` → `fe-dev` (in parallel with server specs by `unit-tester`) → `unit-tester` →
`e2e-tester` → `reviewer` → `create-pr`.
