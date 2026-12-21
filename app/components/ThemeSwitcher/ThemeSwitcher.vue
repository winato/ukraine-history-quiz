<template>
  <div ref="rootRef" class="theme-switcher" @focusout="handleFocusOut" @keydown.esc="handleEscape">
    <button
      ref="buttonRef"
      type="button"
      class="theme-switcher__button"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? menuId : undefined"
      :aria-label="`Тема: ${currentOption.currentLabel}`"
      @click="toggleMenu"
      @keydown.down.prevent="openMenu"
    >
      <svg class="theme-switcher__icon" viewBox="0 0 24 24" aria-hidden="true">
        <path :d="currentOption.iconPath" />
      </svg>
    </button>

    <div
      v-if="isOpen"
      :id="menuId"
      ref="menuRef"
      class="theme-switcher__menu"
      role="menu"
      aria-label="Налаштування"
      @keydown="handleMenuKeydown"
    >
      <div role="group" :aria-labelledby="groupTitleId">
        <div :id="groupTitleId" class="theme-switcher__group-title" role="presentation">Тема</div>
        <button
          v-for="option in THEME_OPTIONS"
          :key="option.preference"
          type="button"
          class="theme-switcher__item"
          role="menuitemradio"
          tabindex="-1"
          :aria-checked="option.preference === themePreference"
          @click="selectTheme(option.preference)"
        >
          <svg class="theme-switcher__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path :d="option.iconPath" />
          </svg>
          {{ option.label }}
          <span v-if="option.preference === themePreference" class="theme-switcher__check" aria-hidden="true">✓</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useTheme } from '~/composables/useTheme'
import type { ThemePreference } from '~/composables/useTheme'
import type { ThemeOption } from './ThemeSwitcher.types'

const SYSTEM_OPTION: ThemeOption = {
  preference: 'system',
  label: 'Системна',
  currentLabel: 'системна',
  iconPath: 'M3 4h18v12H3zM8 20h8M12 16v4',
}

const THEME_OPTIONS: ReadonlyArray<ThemeOption> = [
  SYSTEM_OPTION,
  {
    preference: 'light',
    label: 'Світла',
    currentLabel: 'світла',
    iconPath:
      'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  },
  {
    preference: 'dark',
    label: 'Темна',
    currentLabel: 'темна',
    iconPath: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  },
]

const { themePreference, setThemePreference } = useTheme()

const menuId = useId()
const groupTitleId = useId()

const rootRef = ref<HTMLElement | null>(null)
const buttonRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLElement | null>(null)
const isOpen = ref(false)

const currentOption = computed(
  (): ThemeOption => THEME_OPTIONS.find((option) => option.preference === themePreference.value) ?? SYSTEM_OPTION,
)

// Read from the DOM, so an item added to the menu later gets the keyboard support without changes here
const getMenuItems = (): ReadonlyArray<HTMLElement> => [
  ...(menuRef.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []),
]

const openMenu = async (): Promise<void> => {
  isOpen.value = true
  await nextTick()
  const menuItems = getMenuItems()
  const checkedItem = menuItems.find((menuItem) => menuItem.getAttribute('aria-checked') === 'true')
  const itemToFocus = checkedItem ?? menuItems[0]
  itemToFocus?.focus()
}

const closeMenu = (): void => {
  isOpen.value = false
}

const closeMenuAndFocusButton = (): void => {
  closeMenu()
  buttonRef.value?.focus()
}

const toggleMenu = async (): Promise<void> => {
  if (isOpen.value) {
    closeMenu()
    return
  }
  await openMenu()
}

const selectTheme = (preference: ThemePreference): void => {
  setThemePreference(preference)
  closeMenuAndFocusButton()
}

const handleEscape = (): void => {
  if (isOpen.value) closeMenuAndFocusButton()
}

const toNextItemIndex = (key: string, focusedIndex: number, itemCount: number): number | null => {
  if (key === 'ArrowDown') return (focusedIndex + 1) % itemCount
  if (key === 'ArrowUp') return (focusedIndex - 1 + itemCount) % itemCount
  if (key === 'Home') return 0
  if (key === 'End') return itemCount - 1
  return null
}

const handleMenuKeydown = (event: KeyboardEvent): void => {
  const menuItems = getMenuItems()
  const focusedIndex = menuItems.findIndex((menuItem) => menuItem === document.activeElement)
  const nextIndex = toNextItemIndex(event.key, focusedIndex, menuItems.length)
  if (nextIndex === null) return
  event.preventDefault()
  menuItems[nextIndex]?.focus()
}

const isInsideSwitcher = (target: EventTarget | null): boolean =>
  target instanceof Node && (rootRef.value?.contains(target) ?? false)

// Tab moves on to the next control of the page. No `relatedTarget` means the window lost focus: the menu stays
const handleFocusOut = (event: FocusEvent): void => {
  if (event.relatedTarget && !isInsideSwitcher(event.relatedTarget)) closeMenu()
}

const handleOutsidePointer = (event: Event): void => {
  if (!isInsideSwitcher(event.target)) closeMenu()
}

onMounted(() => document.addEventListener('pointerdown', handleOutsidePointer))
onBeforeUnmount(() => document.removeEventListener('pointerdown', handleOutsidePointer))
</script>

<style lang="scss" scoped>
.theme-switcher {
  position: relative;
  flex-shrink: 0;

  &__button {
    display: flex;
    justify-content: center;
    align-items: center;
    width: 2.25rem;
    height: 2.25rem;
    // Taller than the header's text: the negative margin keeps the header as high as without the button
    margin-block: -0.5rem;
    padding: 0;
    color: $color-text-body;
    background: transparent;
    border: 1.5px solid $color-border-dark;
    border-radius: $radius-md;
    cursor: pointer;
    transition: background 0.15s;

    &:hover {
      background: $color-surface-hover;
    }

    &:focus-visible {
      @include focus-ring;
    }
  }

  &__icon {
    flex-shrink: 0;
    width: 1.15rem;
    height: 1.15rem;
    fill: none;
    stroke: currentcolor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
  }

  &__menu {
    position: absolute;
    top: calc(100% + 0.75rem);
    right: 0;
    min-width: 11rem;
    padding: 0.4rem;
    background: $color-surface;
    border: 1px solid $color-border;
    border-radius: $radius-md;
    box-shadow: $shadow-md;
  }

  &__group-title {
    padding: 0.35rem 0.6rem;
    font-size: 0.75rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    padding: 0.55rem 0.6rem;
    font-family: $font-primary;
    font-size: 0.875rem;
    text-align: left;
    color: $color-text-body;
    background: transparent;
    border: none;
    border-radius: $radius-sm;
    cursor: pointer;

    &:hover {
      background: $color-surface-hover;
    }

    &:focus-visible {
      @include focus-ring;
    }

    &[aria-checked='true'] {
      font-weight: 500;
      color: $color-primary-text;
      background: $color-primary-subtle;
    }
  }

  &__check {
    margin-left: auto;
  }
}
</style>
