# Project notes

## API contract

- `shared/contract/` is the single source of truth for API request/response shapes. Change shapes there, never in `app/api/generated/` (generated, overwritten) or with ad-hoc interfaces in routes or components.
- After any change in `shared/contract/`, run `npm run api:generate` and commit the regenerated `openapi/` and `app/api/generated/` with it. CI fails otherwise.
- `app/api/generated/` doesn't follow the project's code style rules; don't lint or refactor it.
- Frontend data access goes through `app/composables/useQuiz.ts` over the generated hooks; server routes validate input with `server/utils/contract.ts`.
- Models in `server/models/` import the contract with relative paths: tsx scripts (seed, e2e setup) don't resolve Nuxt aliases like `#shared`.

Details: README, section "API contract".
