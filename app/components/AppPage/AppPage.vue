<template>
  <div class="app-page">
    <div class="app-page__bg" />

    <AppHeader :back-to="props.backTo" :back-label="props.backLabel">
      <template v-if="$slots['header-left']" #left>
        <slot name="header-left" />
      </template>
      <template #right>
        <div class="app-page__header-right">
          <span v-if="props.headerLabel" class="app-page__header-label">{{ props.headerLabel }}</span>
          <slot name="header-right" />
          <ThemeSwitcher />
        </div>
      </template>
    </AppHeader>

    <main class="app-page__main">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
import type { AppPageProps } from './AppPage.types'

const props = defineProps<AppPageProps>()
</script>

<style lang="scss" scoped>
.app-page {
  @include page-shell;

  &__bg {
    @include page-glow;
  }

  &__header-right {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
    // Stays on the right when there is nothing on the left (guests have no back link)
    margin-left: auto;
  }

  &__header-label {
    // Gives way first on a phone, so the controls beside it stay whole
    overflow: hidden;
    min-width: 0;
    font-size: 0.85rem;
    font-weight: 500;
    white-space: nowrap;
    color: $color-text-secondary;
    text-overflow: ellipsis;
  }

  &__main {
    position: relative;
    padding-block: 2rem;

    @include container;
  }
}
</style>
