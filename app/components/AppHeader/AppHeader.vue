<template>
  <header class="app-header">
    <div class="app-header__inner" :style="{ maxWidth: props.maxWidth ?? '900px' }">
      <slot name="left">
        <NuxtLink v-if="props.backTo" :to="props.backTo" class="app-header__back">← {{ props.backLabel }}</NuxtLink>
      </slot>
      <slot name="right" />
    </div>
  </header>
</template>

<script setup lang="ts">
interface AppHeaderProps {
  readonly maxWidth?: string
  readonly backTo?: string
  readonly backLabel?: string
}

const props = defineProps<AppHeaderProps>()
</script>

<style lang="scss" scoped>
.app-header {
  position: relative;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid rgba(229, 231, 235, 0.8);

  &__inner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 0 auto;
    padding: 1rem 1.5rem;
  }

  &__back {
    font-size: 0.875rem;
    font-weight: 500;
    text-decoration: none;
    color: $color-primary;
    transition: opacity 0.15s;

    &:hover {
      opacity: 0.75;
    }
  }
}
</style>
