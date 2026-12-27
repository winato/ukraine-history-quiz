---
paths:
  - "server/**"
  - "shared/**"
---

# Server (`server/`)

## Handlers

- Attempt handlers: `defineAttemptHandler((event, { owner, now }) => …, { finalize, allowGuest? })`
  (`server/utils/attempt-handler.ts`): session → `connectToDatabase` → `finalize` (quiz routes pass
  `finalizeExpiredAttempts`, exam routes `finalizeExpiredExamAttempts`). Other handlers call
  `await requireSessionUserId(event)` (`server/utils/session.ts`, an ObjectId, 401 if missing) and `connectToDatabase()`.
- Input: `parseRequestBody` / `parseRouterParams` (`server/utils/contract.ts`, 400 with `message` = first Zod issue,
  `data.issues` = flattened errors).
- Queries: `.lean()`, `.select([...])` when only some fields are read (e.g. `ATTEMPT_SUMMARY_FIELDS` for the list).
  Scope every attempt query with `ownerFilter(owner)` / `findOwnedAttempt`: another owner's attempt is 404 (not 403),
  so existence isn't leaked.
- Errors: always `throw apiError('CODE', overrides?)` (`server/utils/api-errors.ts`), never `createError`
  (`api-errors.spec.ts` fails on it): the body carries `data.code` (in `data` because h3 drops other top-level fields).
- Unique-index races: `isDuplicateKeyError` (`server/utils/db-errors.ts`).
- Map documents to contract types with `toXxx` mappers (`server/utils/quiz-mappers.ts` / `exam-attempts.ts`:
  `_id` → `id`, `Date` → ISO string, strip `isCorrect` from question options); never return raw documents.
- History paging is keyset: cursor = last item's `completedAt` + `_id` (`server/utils/history-cursor.ts`,
  `history-page`).
- Exam modules never import quiz ones. No repository/service layers, Redis or job queues unless asked.

## Auth

- `server/api/auth/[...].ts` is the next-auth handler: credentials provider (bcrypt check against
  `User.passwordHash`), JWT session strategy, `user.id` copied into token and session. Custom `redirect` callback guards
  against sidebase sending the literal string `"undefined"` as callbackUrl.
- `/api/auth/register` is ours (in the contract); everything else under `/api/auth/*` is next-auth and not in the contract.
- `session.user.id` is typed by the next-auth augmentation in `shared/types/next-auth.d.ts` (also included by
  `tsconfig.tests.json`). `owner` is `{ kind: 'user', userId } | { kind: 'guest', guestId }` (`server/utils/attempt-owner.ts`).
- Guest mode: `POST /api/guest/session` sets the sealed httpOnly cookie `uhq-guest` (7 days, `server/utils/guest-session.ts`;
  read with `getCookie` + `unsealSession`, because h3 `useSession` writes a cookie on every call), rate limited in memory
  per IP (`server/utils/rate-limit.ts`). Only handlers with `{ allowGuest: true }` accept guests (start, answers, submit,
  detail); history and delete are user-only. One completed attempt per guest (403 on start). Guest attempts move to the
  account on register and on the first attempt request that carries both a session and the cookie
  (`claimGuestAttempts`); the cookie is then cleared.

## Data

- `connectToDatabase()` caches the connection at module level (survives HMR). Models use the
  `mongoose.models.X ?? mongoose.model(...)` guard, and import the contract with **relative paths**: tsx scripts (seed,
  e2e global setup) don't resolve Nuxt aliases like `#shared` or `~~`.
- `Question`: text, options `{ text, isCorrect }` (≥2, exactly one correct, validated in the schema), category,
  difficulty (from `DIFFICULTIES` in the contract).
- `User`: email (unique, lowercased), passwordHash.
- `TestAttempt`: exactly one of userId / guestId (pre-validate), `status` (`in_progress` | `completed`), `finishReason`
  (`submitted` | `timeout`), `questionIds` (issued set, display order), `startedAt`, `expiresAt` (set once, never
  extended), answers `{ questionId, selectedOptionIndex: number | null, isCorrect? }`, and on completion score,
  totalQuestions, completedAt (required once `completed`). Percentage isn't stored; it's computed in mappers.
  `TestAttemptRecord` is a union on `status` (`ActiveTestAttempt | CompletedTestAttempt`); narrow it with `isInProgress`.
  Attempts saved by old versions are completed with `npm run db:backfill-attempts` (dry run; `-- --apply` writes), which
  must run before deploying: the code has no fallbacks. Only `startedAt` / `expiresAt` may still be missing on those.
  A TTL index removes unclaimed guest attempts 7 days after `startedAt`. Index changes on existing DBs:
  `npm run db:sync-indexes`.
- Quiz lifecycle: `POST /api/tests/start` (one active attempt per user, partial unique index; resumes it) →
  `PUT /api/tests/{id}/answers` (autosave, atomic pipeline update) → `POST /api/tests/{id}/submit`.
  Duration = `runtimeConfig.quizDurationSeconds` (`NUXT_QUIZ_DURATION_SECONDS`, default 600), `SUBMIT_GRACE_SECONDS = 5`.
  The client counts `expiresAt - serverNow` down from receipt, so it reaches 0:00 just after the server deadline; the
  auto-submit at 0:00 (`null` gaps) lands in the grace period: graded from the body, recorded as `timeout` (a submit
  after `expiresAt` is always `timeout`). Manual submits still need every question answered. No cron:
  `finalizeExpiredAttempts(owner, now)` grades expired attempts from saved answers at the start of every attempt handler.
  Completion is one conditional `findOneAndUpdate` on `status: 'in_progress'` (`completeOnce` in
  `attempt-lifecycle.ts`), so concurrent submits grade once; a late submit ignores its body.
- Grading is server-side only (`gradeAnswers`, over the issued questions; missing/`null` = incorrect).
  `GET /api/tests/{id}` answers 409 for an in-progress attempt, since the detail has `correctOptionIndex`.
- Sharing (quiz only, users only): `POST` / `DELETE /api/tests/{id}/share` set / unset `shareToken` on the completed
  attempt (deleting it kills the link; a new share gets a new token). `GET /api/shared-results/{token}` is public and
  returns `SharedResult` only (score, date, answer review): never add anything that identifies the owner or the attempt.
- **Exam** (full НМТ, 30 tasks, 54 points; `exam` in code, never `tests`): variants live in `server/data/exams` (not in
  Mongo; a key fix ships in a PR), only `server/` imports them. `ExamAttempt`: userId (users only), `variantSlug`, status,
  finishReason, startedAt, expiresAt, answers `{ taskNumber, type, optionIndex | optionIndexes | eventIndexes |
  markedOptionIndexes, points? }`, score, maxScore, completedAt. One active exam per user (partial unique index),
  independent of the quiz. Same lifecycle as the quiz (`runtimeConfig.examDurationSeconds`, `NUXT_EXAM_DURATION_SECONDS`,
  default 3600; 5 s grace; `finalizeExpiredExamAttempts`; one conditional completion), but blanks are allowed on manual
  submit, and start on another variant is 409 unless `finishActiveAttempt`. Grading stores points per task (every task
  gets a record, blanks without an answer field), so results survive key fixes. Scoring (`exam-grading.ts`): single 1;
  matching 1 per pair; ordering 3 whole / 2 first+last / 1 first or last; multiple 1 per correct mark (max 3 marks).

## Production config

A production server needs `AUTH_ORIGIN` (or it throws `AUTH_NO_ORIGIN` on start) plus `NEXTAUTH_URL`,
`NUXT_NEXTAUTH_SECRET` and `NUXT_MONGODB_URI`. Runtime config is baked at build time: plain `MONGODB_URI` /
`NEXTAUTH_SECRET` are only read by `nuxt dev` / `nuxt build`, a built server (`.output`, Docker) needs the `NUXT_` names.
`Dockerfile` is multi-stage, runs as `node`, healthcheck on `/health`.
