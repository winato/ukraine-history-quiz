---
paths:
  - "**/*.{ts,vue,js,mjs}"
---

# Code style (TypeScript, Vue)

Binding for every contributor and agent, whatever their personal settings say. `app/api/generated/` is exempt
(orval output). Rules marked **[lint]** are enforced by `npm run lint` (`eslint.config.mjs`) and a hook on every edit;
the rest are checked in review.

## Variables and functions

- `const` only, never `let` / `var`: a changed value is a new variable **[lint]**
- Arrow functions only, never `function` declarations **[lint]**: `const double = (value: number): number => value * 2`

## No loops, no mutation

- No `for`, `for...in`, `for...of`, `while`, `do...while` **[lint]**: use `map` / `filter` / `reduce` / `find` /
  `some` / `every`, `Object.entries` for objects
- No `push` / `pop` / `shift` / `unshift` / `splice` on arrays **[lint]**; no `.sort()` / `.reverse()` in place:
  use `toSorted` / `toReversed` / `toSpliced`, spread, `filter`, `slice`. Specs may push into a local array they own
- Objects: `{ ...source, key: value }`, never assign into an existing object
- Deep clone with `structuredClone()`, never `JSON.parse(JSON.stringify(...))`

## Async and errors

- `async` / `await`, never `.then()` / `.catch()` chains
- Never swallow an error: no empty `catch`, no `catch` that only logs. Rethrow, map it to an API error, or handle it

## Types

- Explicit types on function parameters and return values
- No `any` **[lint]**: `unknown` + narrowing, or a real type
- `interface` for object shapes, `type` for unions and aliases; `satisfies` to check a literal without widening
- `Array<T>` / `ReadonlyArray<T>`, never `T[]` / `readonly T[]` **[lint]**

## Naming

- `camelCase` variables and functions, `PascalCase` types and components, `UPPER_SNAKE_CASE` constants
- Booleans start with `is` / `has` / `can` / `should`; composables with `use`
- Names say what the value is in the domain. No single letters or abbreviations (`a`, `x`, `i`, `cb`, `fn`, `arr`,
  `obj`, `el`, `val`, `tmp`, `res`, `err`) and no vague names (`data`, `info`, `item`, `result`, `response`
  without context). Callback parameters too: `orders.map((order) => order.total)`

## Comments

- Explain why, never what. No comment that restates the code
- Rename or extract before reaching for a comment
- JSDoc only on exported public API, not on internal helpers

## Imports

- Named imports; default only when the library has nothing else. Never `import * as` for one member
- Group: external → internal → types
- Aliases (`~/`, `~~/`, `#shared`) over deep relative paths

## Modern syntax

- Optional chaining, `??` over `||` for defaults, `??=`, destructuring with meaningful names, template literals
  **[lint]** (`prefer-template`)

## Vue

- `<script setup lang="ts">` only, block order template → script → style **[lint]**
- One component per file, file name = component name in `PascalCase`, folder layout from the `fe-architect` skill
- Props and emits are typed and declared only in the sibling `<Name>.types.ts`, then imported:
  `defineProps<UserCardProps>()`, `defineEmits<UserCardEmits>()` **[lint]**. No runtime prop declarations
- No complex logic in the template: name it as a `computed` / `const` in `<script setup>` or move it to a composable
- Split a component past ~150 lines of template + script

## State

- Local UI state: `ref` / `computed` in the component
- Server data: TanStack Query, only through the generated hooks via `useQuiz.ts` / `useExam.ts` (see `frontend.md`).
  Never rebuild it with `ref` + `onMounted` / `watchEffect`
- Pinia only for real cross-route client state (not installed yet)

## Modules

- Utilities are pure and live with the feature that owns them; promote to a shared place only when three or more
  features use them
