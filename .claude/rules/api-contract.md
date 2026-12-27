---
paths:
  - "shared/contract/**"
  - "app/api/**"
  - "openapi/**"
  - "orval.config.ts"
  - "server/api/**"
---

# API contract

- Change request/response shapes only in `shared/contract/` (`common.ts`, `questions.ts`, `tests.ts`, `auth.ts`, …);
  add/modify endpoints in `shared/contract/openapi.ts` with an explicit `operationId` (becomes the hook name:
  `listQuestions` → `useListQuestions`) and a `tags` entry (becomes the folder).
- Then `npm run api:generate` and commit contract + `openapi/` + `app/api/generated/` together.
  CI job `contract` (required on `main`) fails if they differ.
- Never edit `app/api/generated/` or `openapi/` by hand (denied in `.claude/settings.json`). Never add ad-hoc API
  interfaces in routes or components.
- FE imports types from `~/api/generated/model`; server imports them from `#shared/contract/*`.
- Generated mutations take `{ data }` (body) or `{ id }` (path param) as variables.
- Mongoose models are the DB shape, not derived from the contract: a new persisted field must be added to both.
- A new error code goes into `API_ERROR_CODES` (`shared/contract/common.ts`) + the catalog in
  `server/utils/api-errors.ts`, then `npm run api:generate`.
- New tag → add its `get<Tag>Mock()` to `app/api/mocks/handlers.ts` and its response mocks to
  `tests/unit/contract.spec.ts`.
- `override.mock.properties` in `orval.config.ts` matches by property name across all schemas.
- The exam answer union exists twice in the contract (`ExamAnswer`, `SavedExamAnswer`) to avoid zod-openapi `*Output`
  duplicates.
- `server/api/auth/[...].ts` has its own Zod credentials schema (`z.string().email()`); it's not part of the contract
  because next-auth owns that endpoint.
- Full walkthrough with examples: README, section "API contract".
