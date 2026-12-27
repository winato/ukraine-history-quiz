---
paths:
  - "app/**/*.{vue,ts,scss,css}"
---

# Frontend (`app/`)

## Base components

Styles are plain SCSS (no Tailwind). Fonts: `@nuxt/fonts` self-hosts Ubuntu (weights in `nuxt.config.ts`), no Google CDN.
Base components: pages use `AppPage` (backdrop, header, `main` in the one 1080px `container`), buttons and button-like links
use `AppButton` (`variant`, `size`, `to`, `isDisabled`), plus `RetryButton` and `OptionLetter`. The score card on both
results pages is `AttemptResultSummary`. Don't restyle buttons or set container widths in pages. Every header is
`AppHeader` (the landing page's with `isTransparent`), `$header-height` high whatever is in it: its content stays on one
line. `/exam/take` puts `ExamNav` in a sticky sidebar from `$breakpoint-sidebar` and in a collapsible row below it; the
switch is CSS only, because the page is server-rendered. `tests/unit/setup.ts` registers these globally for specs.

Mixins in `_mixins.scss` (auto-injected with `_variables.scss`): `page-shell`, `page-glow`, `container`, `button-base`,
`button-primary`, `focus-ring`, `visually-hidden`, `tone`, `option-tile`, `option-tile-selected`, `alert-error`,
`load-error`, `skeleton`, `skeleton-block`, `skeleton-stack`.

## Theme (light / dark)

`app/assets/css/theme.css` holds every color, gradient and shadow as a custom property, light on `:root` and dark on
`:root.dark`; `_variables.scss` has a Sass alias for each (`$color-surface: var(--color-surface)`), and components use
only the aliases, never hex literals. To add a color: a value in both blocks + an alias (`tests/unit/theme-tokens.spec.ts`
fails on a missing one and on a hardcoded color in a component). Sass color functions can't take these tokens.
Filled backgrounds use `$color-*-fill` with `$color-on-fill` text; `$color-primary` is for links, borders and accents
(in dark it is too light for white text). `$color-image-backing` stays white: exam scans are never recolored.
Use the `-text` shades (`$color-success-text`, …) for small text on tinted backgrounds: base shades fail WCAG AA.

`@nuxtjs/color-mode` puts the class on `<html>` before the first paint. The choice is in the `uhq-theme` cookie, not
localStorage, so SSR knows it and hydration doesn't flash the system theme. Only `useTheme()` touches `useColorMode`;
the UI is `ThemeSwitcher` (in `AppPage`, the landing header and `AuthCard`), whose menu supports any `role="menuitem*"`
item added later.

## Talking to the API

1. A page calls a composable from `useQuiz.ts` / `useExam.ts` (e.g. `useTestHistory()`, `useStartTestAttempt()`):
   the only places that touch generated hooks. Never `$fetch` an API route, never pass a response generic to `$fetch`.
2. It wraps an orval hook (`useListTestAttempts`), which calls the generated request function.
3. The request goes through `apiFetcher` → Nuxt `$fetch` (ofetch). Non-2xx throws `FetchError`; the error body
   (`ErrorResponse`) is in `error.data`. During SSR it uses `useRequestFetch` to forward cookies.
4. Branch on errors with `isApiError(error, code)` / `getApiErrorCode` (`utils/api-error.ts`): on `data.code`,
   never on HTTP status.

Query keys come from orval: `['infinite','api','tests']` for the history, `['api','tests', id]` for one attempt.
History is an infinite query (orval `operations.listTestAttempts.query.useInfinite`): `GET /api/tests` returns
`{ items, nextCursor }`, 10 per page (`TEST_HISTORY_PAGE_SIZE`), cursor = last item's `completedAt` + `_id`, so
deletes/new attempts don't shift pages. `useTestHistory` flattens pages via `select`; `HistoryLoadMore` triggers
`fetchNextPage` from an IntersectionObserver sentinel.
Exam keys: `['api','exams']` (variants, with `activeAttemptId`/`bestScore`), `['infinite','api','exam-attempts']`
(history, same cursor paging), `['api','exam-attempts', id]` (detail); start/submit/delete invalidate variants + history.

`ReturnType<typeof useGeneratedHook>` loses the data type (generic → `unknown`); use an instantiation expression and
pass the same generic explicitly: `useListQuestions<ListQuestionsQueryResult>(...)`.

## Pages and routes

- `definePageMeta({ middleware: 'auth', title })` for protected pages, `definePageMeta({ auth: false })` for public ones
  (nuxt-auth `globalAppMiddleware` is off); `middleware: 'auth-or-guest'` for `/quiz/take` and `/quiz/results/[id]`.
  `app.vue` adds the site name to `title` (`PageMeta` augmented in `app/types/`).
- Paths only from `ROUTES` and the helpers in `utils/routes.ts`: no route literals elsewhere in `app/`.
- Login/register pass a sanitised `callbackUrl` (`utils/callback-url.ts`): only same-origin paths are followed.
- Exam code never imports quiz-specific modules.
- A new page or UI state goes into `tests/e2e/accessibility.spec.ts` (axe, both themes).
