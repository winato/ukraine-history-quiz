<template>
  <header :class="['app-header', { 'app-header--transparent': props.isTransparent }]">
    <div class="app-header__inner">
      <slot name="left">
        <NuxtLink v-if="props.backTo" :to="props.backTo" class="app-header__back">← {{ props.backLabel }}</NuxtLink>
      </slot>
      <slot name="right" />
    </div>
  </header>
</template>

<script setup lang="ts">
import type { AppHeaderProps } from './AppHeader.types'

const props = defineProps<AppHeaderProps>()
</script>

<style lang="scss" scoped>
.app-header {
  position: relative;
  // `backdrop-filter` makes a stacking context: without it the page content covers menus opened from the header
  z-index: 10;
  // Fixed, so the page doesn't jump between pages with different header content
  height: $header-height;
  background: $color-surface-header;
  backdrop-filter: blur(8px);
  border-bottom: 1px solid $color-border-header;

  &--transparent {
    background: none;
    backdrop-filter: none;
    border-bottom-color: transparent;
  }

  &__inner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    height: 100%;

    @include container;
  }

  &__back {
    flex-shrink: 0;
    font-size: 0.875rem;
    font-weight: 500;
    white-space: nowrap;
    text-decoration: none;
    color: $color-primary;
    transition: opacity 0.15s;

    &:hover {
      opacity: 0.75;
    }
  }
}
</style>
