<template>
  <component
    :is="props.isDisabled ? 'div' : NuxtLink"
    :to="props.isDisabled ? undefined : props.to"
    :class="['mode-card', props.isDisabled ? 'mode-card--disabled' : 'mode-card--link']"
  >
    <img class="mode-card__image" :src="imageUrl" alt="" width="128" height="128" loading="lazy">
    <h2 class="mode-card__title">{{ props.title }}</h2>
    <p class="mode-card__description">{{ props.description }}</p>
    <ul class="mode-card__facts">
      <li v-for="fact in props.facts" :key="fact" class="mode-card__fact">{{ fact }}</li>
    </ul>
    <p v-if="props.hint" class="mode-card__hint">{{ props.hint }}</p>
    <span class="mode-card__cta">{{ props.ctaLabel }}</span>
  </component>
</template>

<script setup lang="ts">
import { computed, resolveComponent } from 'vue'
import { toExamImageUrl } from '~/utils/exam'

interface ModeCardProps {
  readonly title: string
  readonly description: string
  readonly facts: ReadonlyArray<string>
  readonly ctaLabel: string
  readonly to: string
  readonly imageSrc: string
  readonly isDisabled?: boolean
  readonly hint?: string
}

const props = defineProps<ModeCardProps>()

const NuxtLink = resolveComponent('NuxtLink')

const { baseURL } = useRuntimeConfig().app

const imageUrl = computed((): string => toExamImageUrl(baseURL, props.imageSrc))
</script>

<style lang="scss" scoped>
.mode-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
  width: 100%;
  height: 100%;
  padding: 1.5rem;
  text-decoration: none;
  background: $color-surface;
  border: 1.5px solid transparent;
  border-radius: $radius-xl;
  box-shadow: $shadow-sm;
  transition: box-shadow 0.15s, transform 0.15s, border-color 0.15s;

  &--link:hover,
  &--link:focus-visible {
    border-color: $color-primary-border;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.09);
    transform: translateY(-2px);
  }

  &--disabled {
    cursor: not-allowed;
  }

  &__image {
    width: 7rem;
    height: auto;
    aspect-ratio: 1;
    margin-bottom: 0.25rem;
    // The icons are rounded squares on a light backdrop: clip its corners off
    border-radius: 22%;
  }

  &--disabled &__image {
    filter: grayscale(0.6);
    opacity: 0.7;
  }

  &__title {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__description {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.5;
    color: $color-text-body;
  }

  &__facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__fact {
    padding: 0.2rem 0.6rem;
    font-size: 0.78rem;
    font-weight: 500;
    color: $color-primary;
    background: $color-primary-subtle;
    border-radius: $radius-full;
  }

  &__hint {
    margin: 0;
    font-size: 0.8rem;
    color: $color-text-secondary;
  }

  &__cta {
    display: inline-flex;
    margin-top: auto;
    padding: 0.6rem 1.25rem;
    font-size: 0.9rem;

    @include button-primary;
  }

  // Not a real disabled control, so axe checks its contrast: a grey button instead of a faded blue one
  &--disabled &__cta {
    color: $color-text-secondary;
    background: $color-surface-hover;
    border: 1.5px solid $color-border;
    box-shadow: none;
    cursor: not-allowed;
  }
}
</style>
