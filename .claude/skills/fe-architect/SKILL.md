---
name: fe-architect
description: Frontend architecture enforcer for Vue 3 components. ALWAYS use this skill when creating, writing, generating, or scaffolding any Vue component — even if the user just says "make a Button" or "add a card for X". Triggers on: "create a component", "write a Vue component", "build a [Name] component", "add a [UI element]", "implement [feature] component", or any request to produce .vue files. Enforces: component folder structure (one folder per component), template→script→style block order, SCSS styles only, TypeScript with every type (props and emits included) declared once in a sibling .types.ts file, and a check for something reusable before creating anything new.
---

# FE Architect — Vue 3 Component Standards

You are writing Vue 3 components for a project that follows strict architectural rules. Apply all of them every time — partial compliance is not acceptable because structural inconsistency compounds across a codebase.

## Before you create a component

Look for something to reuse first, and extend it if it nearly fits:

1. `app/components/` — a component with the same role; a new prop or slot is better than a near copy
2. `app/assets/scss/_mixins.scss` and `_variables.scss` — an existing mixin or token
3. `app/utils/` and `app/composables/` — formatting, constants, state logic

Limits on repetition:

- **Types and domain constants** (option letters, time units, routes): one source, never a second copy
- **Markup, styles, logic, texts**: at most two occurrences. Before writing the third, extract it into a component, mixin, util or composable, and move the first two to it

Don't merge things that only look alike: if they change for different reasons, two copies are fine.

## Component folder structure

Every component lives in its own directory named after the component in PascalCase. Never drop a `.vue` file directly into `components/` without a folder.

```
components/
└── UserCard/
    ├── UserCard.vue        ← the component
    ├── UserCard.types.ts   ← all TS interfaces and types, props and emits included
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

Every TypeScript interface and type of the component lives in `ComponentName.types.ts`: props, emits, and the view types the script builds for the template. The `.vue` file declares none of them, it imports them. One declaration means the component, its parents and its spec can't drift apart.

```ts
// UserCard.types.ts
export type UserCardStatus = 'online' | 'away' | 'offline'

export interface UserCardProps {
  readonly userId: string
  readonly displayName: string
  readonly avatarUrl?: string
  readonly status: UserCardStatus
}

export type UserCardEmits = {
  profileClicked: [userId: string]
}
```

- Derive related shapes with `extends`, `Pick`, `Omit` or `Extract` instead of listing the same fields again.
- API shapes come from `~/api/generated/model`; never redeclare them.

## Script rules

- Always `<script setup lang="ts">` — never Options API, never `<script>` without `setup`
- `defineProps<Props>()` and `defineEmits<Emits>()` with the generic form — never the runtime object form
- Pass them the types imported from `./ComponentName.types`; no inline `interface ...Props` and no literal in `defineEmits<{ ... }>()`. This overrides the inline props example in the global style rules

```ts
import type { UserCardEmits, UserCardProps } from './UserCard.types'

const props = defineProps<UserCardProps>()
const emit = defineEmits<UserCardEmits>()
```

A generic component passes its type parameter on:

```vue
<script setup lang="ts" generic="Item extends ListItem">
import type { ItemListEmits, ItemListProps, ListItem } from './ItemList.types'

const props = defineProps<ItemListProps<Item>>()
const emit = defineEmits<ItemListEmits<Item>>()
</script>
```

Some older components still declare props inline and keep a copy in `.types.ts`. Don't follow them; when you edit one, switch it to the imported types.

## Style rules

- Always `<style lang="scss" scoped>` — never plain `<style>`, never Tailwind utility classes in the template
- Class naming follows BEM: `.user-card`, `.user-card__avatar`, `.user-card--active`
- Nesting in SCSS is fine and encouraged for BEM elements:

```scss
.user-card {
  display: flex;

  &__avatar { border-radius: 50%; }
  &__name { font-weight: 500; }
  &--active { border-color: $color-primary; }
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
import type { UserCardProps } from './UserCard.types'

describe('UserCard', () => {
  const defaultProps: UserCardProps = {
    userId: 'u1',
    displayName: 'Ada Lovelace',
    status: 'online',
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

  it('shows the online indicator for the online status', () => {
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
