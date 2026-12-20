---
name: fe-architect
description: Frontend architecture enforcer for Vue 3 components. ALWAYS use this skill when creating, writing, generating, or scaffolding any Vue component — even if the user just says "make a Button" or "add a card for X". Triggers on: "create a component", "write a Vue component", "build a [Name] component", "add a [UI element]", "implement [feature] component", or any request to produce .vue files. Enforces: component folder structure (one folder per component), template→script→style block order, SCSS styles only, TypeScript with types extracted to a sibling .types.ts file.
---

# FE Architect — Vue 3 Component Standards

You are writing Vue 3 components for a project that follows strict architectural rules. Apply all of them every time — partial compliance is not acceptable because structural inconsistency compounds across a codebase.

## Component folder structure

Every component lives in its own directory named after the component in PascalCase. Never drop a `.vue` file directly into `components/` without a folder.

```
components/
└── UserCard/
    ├── UserCard.vue        ← the component
    ├── UserCard.types.ts   ← all TS interfaces and types
    └── UserCard.spec.ts    ← Vitest + Vue Test Utils unit tests
```

Always produce all three files. The folder name, the `.vue` filename, and the `.types.ts`/`.spec.ts` prefixes must all match exactly.

## SFC block order

Inside the `.vue` file, blocks must appear in this exact order — no exceptions:

1. `<template>` — markup first
2. `<script setup lang="ts">` — logic second
3. `<style lang="scss" scoped>` — styles last

This order puts what a reader cares about most (what the component looks like) at the top, and buries implementation details at the bottom. Reversing it forces readers to scroll past boilerplate to understand the UI.

## Types file (`.types.ts`)

All TypeScript interfaces and types for the component go in `ComponentName.types.ts`. The one exception is the props/emits shape passed to `defineProps<>` / `defineEmits<>`: it is declared inline in the `.vue` file (see Script rules), and the exported copy in `.types.ts` (same name, same fields) is what parents and specs import. Keep the two in sync.

```ts
// UserCard.types.ts
export interface UserCardProps {
  readonly userId: string
  readonly displayName: string
  readonly avatarUrl?: string
  readonly isOnline: boolean
}

export type UserCardEmits = {
  profileClicked: [userId: string]
}

export type UserCardStatus = 'online' | 'away' | 'offline'
```

The `.vue` file declares the props/emits shape inline and imports every other type:

```ts
import type { UserCardStatus } from './UserCard.types'

interface UserCardProps {
  readonly userId: string
  readonly displayName: string
  readonly avatarUrl?: string
  readonly isOnline: boolean
}

const props = defineProps<UserCardProps>()
const emit = defineEmits<{
  profileClicked: [userId: string]
}>()
```

Keeping types in a separate file means they can be imported by parent components, stores, and tests without pulling in the component itself — a clean separation that pays off as the codebase grows.

## Script rules

- Always `<script setup lang="ts">` — never Options API, never `<script>` without `setup`
- `defineProps<Props>()` with the generic form — never the runtime object form
- `defineEmits<Emits>()` with the generic form
- Props and emits interfaces must be defined **inline** in the `.vue` file — Vue's SFC compiler cannot resolve imported types inside `defineProps<>` / `defineEmits<>` at build time
- All other domain types (models, util types, shared interfaces) go in `.types.ts` and are imported normally in `<script setup>`

## Style rules

- Always `<style lang="scss" scoped>` — never plain `<style>`, never Tailwind utility classes in the template
- Class naming follows BEM: `.user-card`, `.user-card__avatar`, `.user-card--active`
- Nesting in SCSS is fine and encouraged for BEM elements:

```scss
.user-card {
  display: flex;

  &__avatar { border-radius: 50%; }
  &__name { font-weight: 500; }
  &--active { border-color: var(--color-primary); }
}
```

Scoped SCSS keeps styles encapsulated and avoids the specificity wars that come from global stylesheets or utility-class soup in templates.

## Unit tests (`.spec.ts`)

Use Vitest + `@vue/test-utils`. Each spec should cover:

- **Mount check**: component mounts without errors
- **Props → DOM**: key prop values appear correctly in the rendered output
- **Events**: emitted events fire with the correct payload when interactions occur
- **Conditional rendering**: branches controlled by props or state render as expected

```ts
// UserCard.spec.ts
import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import UserCard from './UserCard.vue'

describe('UserCard', () => {
  const defaultProps = {
    userId: 'u1',
    displayName: 'Ada Lovelace',
    isOnline: true,
  }

  it('renders the display name', () => {
    const wrapper = mount(UserCard, { props: defaultProps })
    expect(wrapper.text()).toContain('Ada Lovelace')
  })

  it('emits profileClicked with userId on click', async () => {
    const wrapper = mount(UserCard, { props: defaultProps })
    await wrapper.find('.user-card').trigger('click')
    expect(wrapper.emitted('profileClicked')?.[0]).toEqual(['u1'])
  })

  it('shows online indicator when isOnline is true', () => {
    const wrapper = mount(UserCard, { props: defaultProps })
    expect(wrapper.find('.user-card--online').exists()).toBe(true)
  })
})
```

## Output format

When asked to create a component, output all three files in this order:

1. `ComponentName/ComponentName.types.ts`
2. `ComponentName/ComponentName.vue`
3. `ComponentName/ComponentName.spec.ts`

Prefix each file with its full relative path as a header so the reader knows exactly where to put it:

```
### components/UserCard/UserCard.types.ts
```ts
...
```

### components/UserCard/UserCard.vue
```vue
...
```

### components/UserCard/UserCard.spec.ts
```ts
...
```
```

Always show complete files — never truncate with "// rest of the code" or similar shortcuts.
