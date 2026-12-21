<template>
  <NuxtLink v-if="props.to && !props.isDisabled" :to="props.to" :class="buttonClasses">
    <slot />
  </NuxtLink>
  <button v-else :type="props.type" :disabled="props.isDisabled" :class="buttonClasses">
    <slot />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AppButtonProps } from './AppButton.types'

const props = withDefaults(defineProps<AppButtonProps>(), { variant: 'primary', size: 'md', type: 'button' })

const buttonClasses = computed(
  (): ReadonlyArray<string> => ['app-button', `app-button--${props.variant}`, `app-button--${props.size}`],
)
</script>

<style lang="scss" scoped>
.app-button {
  display: inline-flex;
  justify-content: center;
  align-items: center;

  @include button-base;

  &--sm {
    padding: 0.4rem 0.9rem;
    font-size: 0.85rem;
  }

  &--md {
    padding: 0.6rem 1.35rem;
    font-size: 0.9rem;
  }

  &--lg {
    padding: 0.7rem 2rem;
    font-size: 0.95rem;
  }

  &--primary {
    @include button-primary;
  }

  &--secondary {
    color: $color-primary;
    background: $color-surface;
    border-color: $color-primary-border;

    &:hover:not(:disabled) {
      background: $color-primary-subtle;
      transform: translateY(-1px);
    }
  }

  &--neutral {
    color: $color-text-body;
    background: $color-surface;
    border-color: $color-border;

    &:hover:not(:disabled) {
      background: $color-surface-hover;
      border-color: $color-border-dark;
    }
  }

  &--danger {
    color: $color-on-fill;
    background: $color-danger-fill;

    &:hover:not(:disabled) {
      background: $color-danger-fill-hover;
    }
  }

  &--success {
    color: $color-on-fill;
    background: $color-success-fill;
    box-shadow: $shadow-btn-success;

    &:hover:not(:disabled) {
      background: $color-success-fill-hover;
      transform: translateY(-1px);
    }
  }
}
</style>
