---
name: scss-order
description: SCSS property ordering enforcer. ALWAYS use this skill when writing, editing, or reviewing any SCSS or CSS — including <style lang="scss"> blocks in Vue components. Triggers on: writing styles, adding CSS properties, reviewing SCSS, refactoring styles. Enforces a strict 5-group property order: positioning → display/layout → sizes → spacing → typography → everything else.
---

# SCSS Property Order

Properties inside every rule block must follow this exact group order. Within each group, keep the listed sequence. Never mix properties from different groups.

## Group order

### 1. Positioning
Controls where the element sits in the document flow. Goes first because it determines whether the following layout properties even apply.

```scss
position
top
right
bottom
left
z-index
```

### 2. Display & layout
How the element and its children are arranged. Flex/grid sub-properties follow immediately after `display`.

```scss
display
flex-direction
flex-wrap
justify-content
align-items
align-self
align-content
gap
grid-template-columns
grid-template-rows
grid-column
grid-row
overflow
overflow-x
overflow-y
```

### 3. Sizes
The box dimensions.

```scss
width
min-width
max-width
height
min-height
max-height
```

### 4. Spacing
External and internal spacing.

```scss
margin
margin-top
margin-right
margin-bottom
margin-left
padding
padding-top
padding-right
padding-bottom
padding-left
```

### 5. Typography
Text rendering properties.

```scss
font-family
font-size
font-weight
font-style
line-height
letter-spacing
text-align
text-transform
text-decoration
white-space
color
```

### 6. Everything else
Visual decoration, borders, backgrounds, transitions, cursors — in any order within this group.

```scss
background
background-color
border
border-radius
box-shadow
opacity
cursor
transition
transform
// ...
```

---

## Example — correct order

```scss
.quiz-option {
  // 1. positioning
  position: relative;
  z-index: 1;

  // 2. display & layout
  display: flex;
  align-items: center;
  gap: 12px;
  overflow: hidden;

  // 3. sizes
  width: 100%;
  min-height: 48px;

  // 4. spacing
  padding: 12px 16px;

  // 5. typography
  font-size: 0.9rem;
  font-weight: 500;
  line-height: 1.4;
  color: #111827;

  // 6. everything else
  background: #fff;
  border: 1.5px solid #e5e7eb;
  border-radius: 0.75rem;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
```

## Example — wrong order (do not write this)

```scss
// ✗ BAD — mixed groups, typography before layout
.quiz-option {
  color: #111827;         // typography before display
  display: flex;
  border-radius: 8px;     // decoration before spacing
  padding: 12px;
  font-size: 0.9rem;
  position: relative;     // positioning last
}
```

---

## `@include`

Put `@include` after the rule's own declarations (blank line before it) and before nested selectors.
Mixins from `_mixins.scss` can emit nested rules (`&:hover`, `@keyframes`), and declarations after a
nested rule trigger Sass's mixed-declarations deprecation.

```scss
.auth-page__submit {
  padding: 0.75rem;
  font-size: 0.95rem;

  @include button-primary;

  &--wide { width: 100%; }
}
```

## Nested rules & modifiers

Apply the same group order inside every nested block — including BEM modifiers, pseudo-classes, and media queries.

```scss
.user-card {
  // 1–6 in order...

  &__avatar {
    // 1–6 again for this element
    display: flex;
    width: 40px;
    height: 40px;
    border-radius: 50%;
  }

  &--online {
    // 1–6 for the modifier
    border-color: #22c55e;
  }

  &:hover {
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    cursor: pointer;
  }
}
```

---

## When reviewing existing SCSS

If asked to review or touch existing styles, reorder any out-of-order properties silently as part of the change — no need to flag every violation separately. The goal is a codebase where any developer can find a property by scanning top-to-bottom through predictable groups.
