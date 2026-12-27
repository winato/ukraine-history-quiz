# Nuxt Minimal Starter

Look at the [Nuxt documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Prerequisites, the same for every contributor (CI uses the same versions):

- Node 24 (`.nvmrc`: `nvm use`) and npm. Not pnpm / yarn / bun: they ignore `package-lock.json`
- Docker (MongoDB via `docker compose up -d`)
- `jq`: the Claude Code hooks in `.claude/hooks/` (lint on every edit, read-only reviewer) need it
- `gh`, signed in, with the `project` scope for the ticket board: `gh auth refresh -s project`

Install dependencies from the lockfile:

```bash
npm ci
```

## Claude Code

All rules Claude follows here are in the repo: `CLAUDE.md`, `.claude/rules/` (code style in `code-style.md`),
`.claude/skills/`, `.claude/agents/` and the shared `.claude/settings.json` (permissions, hooks). Personal
instructions in `~/.claude/` must not hold project rules: put a rule that changes the code here, so every contributor
gets it. `.claude/settings.local.json` (gitignored) is only for personal permission shortcuts.

Recommended model: Fable (`/model fable`). The project doesn't pin it, but other models give different code.

## Development Server

Start the development server on `http://localhost:3000`:

```bash
npm run dev
```

## Production

Build the application for production:

```bash
npm run build
```

Locally preview production build:

```bash
npm run preview
```

### Docker

The `Dockerfile` builds a self-contained image (Nitro's `.output`, no `node_modules`) that runs as `node`
and reports health from `GET /health` (200 when MongoDB answers a ping, 503 otherwise).

```bash
NEXTAUTH_SECRET=change-me docker compose --profile app up -d --build   # app on :3000 + MongoDB
```

A built server reads runtime config only from `NUXT_`-prefixed variables: pass `NUXT_MONGODB_URI` and
`NUXT_NEXTAUTH_SECRET`, plus `AUTH_ORIGIN` and `NEXTAUTH_URL` (see `.env.example`).

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

## API contract

Request and response shapes are defined once, as Zod schemas in [`shared/contract/`](shared/contract). Everything else is derived from them:

```
shared/contract/*.ts ──► server: validates requests, types responses
        │
        └─► openapi/openapi.json ──► orval ──► app/api/generated/
                                               ├─ model/       TypeScript types
                                               ├─ endpoints/   request functions + vue-query hooks
                                               └─ *.msw.ts     MSW handlers with faker data
```

### Changing the API

1. Edit the schemas or `shared/contract/openapi.ts` (paths, operation IDs, status codes).
2. Run `npm run api:generate`.
3. Commit the contract together with the regenerated `openapi/` and `app/api/generated/`.

CI regenerates both and fails if the committed files differ, so a contract change can't ship without the client. Never edit `app/api/generated/` by hand: the next generation overwrites it.

| Script | What it does |
| --- | --- |
| `npm run api:spec` | Writes `openapi/openapi.json` from the Zod contract |
| `npm run api:client` | Generates the client, hooks and mocks with orval (`orval.config.ts`) |
| `npm run api:generate` | Both, in order |

### Quiz attempts

The server owns each attempt: `POST /api/tests/start` picks 10 random questions and sets the deadline
(`expiresAt`, from `NUXT_QUIZ_DURATION_SECONDS`, default 600). A user has at most one active attempt, and
calling `start` again resumes it with the saved answers. `PUT /api/tests/{id}/answers` saves each answer as
it is given. `POST /api/tests/{id}/submit` grades exactly the issued questions; after the deadline plus a 5 s
grace it ignores the body and grades the saved answers (`finishReason: timeout`). There is no scheduled job:
every attempt endpoint first finalizes the user's expired attempts. An attempt's review
(`GET /api/tests/{id}`) answers 409 until it is completed, because it shows the correct answers.

### Guest attempts

A visitor can take one quiz without an account. `POST /api/guest/session` sets an httpOnly sealed cookie
(`uhq-guest`, 7 days) holding a random guest id; start, answers, submit and the review accept it in place of a
session, while history and delete stay signed-in only. A guest with a completed attempt gets 403 on `start`.
Registering, or the first attempt request after signing in, moves the guest's attempts to the account and
clears the cookie. Unclaimed guest attempts are removed by a TTL index 7 days after they started.

Guest session creation is limited to 10 per IP per hour. The counter lives in memory: it resets on restart
and is per instance, and it trusts `X-Forwarded-For`, so run the app behind a proxy that sets that header.

Databases created before guest mode still have the old one-active-attempt index on `userId`, which makes
guest attempts collide. Replace it once with:

```bash
npm run db:sync-indexes
```

Attempts saved by older versions lack fields that the app now requires. **Before deploying this version** to a
database with such attempts, fill them in; otherwise those attempts disappear from the history and the mistakes
list. The script only adds missing fields, can be run again, and is safe while the previous version is still live.
Run it from a checkout (the Docker image doesn't include it):

```bash
MONGODB_URI=… npm run db:backfill-attempts              # dry run: only counts
MONGODB_URI=… npm run db:backfill-attempts -- --apply   # writes
```

### Using it

- **Frontend:** use the hooks through [`app/composables/useQuiz.ts`](app/composables/useQuiz.ts), which adds caching policy and cache updates. Types come from `~/api/generated/model`.
- **Server:** validate input with `parseRequestBody` / `parseRouterParams` from [`server/utils/contract.ts`](server/utils/contract.ts) and type handler results with the contract types from `#shared/contract/*`.

### API docs

`npm run dev`, then open <http://localhost:3000/docs> (Scalar UI; "Try it" uses your session cookie). The raw spec is at `/_openapi.json`. Both answer 404 in a production build unless `NUXT_API_DOCS=true` is set.

### Mocks

- **Unit tests** run against an MSW server preloaded with the generated handlers ([`tests/unit/setup.ts`](tests/unit/setup.ts)). Any request without a handler fails the test. Override a response per test:

  ```ts
  mockApiServer.use(getListTestAttemptsMockHandler([attemptSummary]))
  ```

  Specs that need browser APIs run in happy-dom, whose `Request` breaks MSW for POST/DELETE. Specs that make real requests through the client should start with `// @vitest-environment node`, as [`useQuiz.spec.ts`](app/composables/useQuiz.spec.ts) does.

- **Mock preview:** `npm run dev:mocks` runs the app with every API and auth request answered in the browser by MSW. MongoDB and a real account aren't needed. You start signed in, any credentials sign you back in, and SSR is off in this mode. The flag is read at build time, so regular builds contain no MSW code.

### PR previews

Every PR from this repository gets a mock preview on GitHub Pages ([`pr-preview.yml`](.github/workflows/pr-preview.yml)). A bot comment on the PR links to:

- the app: `https://winato.github.io/ukraine-history-quiz/pr-preview/pr-<number>/`
- its API docs: the same URL plus `docs/`

The preview is rebuilt on each push and removed when the PR closes. It runs fully in the browser on the generated mocks, so it shows UI and contract changes but not backend behaviour. Reloading a page with a dynamic URL (e.g. `/quiz/results/<id>`) gives a 404, because a static host has no page for it. Navigate there from the start screen instead.

Build it locally with `npm run build:mock-preview`: a static site in `.output/public` with the docs in `docs/`. Set `NUXT_APP_BASE_URL` to serve it from a sub-path.

Setup (already done for this repository): Settings → Pages → Deploy from a branch → `gh-pages` / root. The workflow creates `gh-pages` with a root `.nojekyll`, because Jekyll would hide Nuxt's `_nuxt/` folder. Previews for PRs from forks are skipped: the workflow token can't push for them.
