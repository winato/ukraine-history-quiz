<template>
  <section class="guest-prompt" aria-labelledby="guest-prompt-title">
    <h2 id="guest-prompt-title" class="guest-prompt__title">{{ props.title }}</h2>
    <p class="guest-prompt__text">{{ props.text }}</p>
    <div class="guest-prompt__actions">
      <NuxtLink :to="registerLink" class="guest-prompt__btn-primary">Зареєструватись</NuxtLink>
      <NuxtLink :to="loginLink" class="guest-prompt__btn-secondary">Увійти</NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface GuestRegisterPromptProps {
  readonly title: string
  readonly text: string
  readonly callbackPath: string
}

const props = defineProps<GuestRegisterPromptProps>()

const callbackQuery = computed((): string => `callbackUrl=${encodeURIComponent(props.callbackPath)}`)
const registerLink = computed((): string => `/register?${callbackQuery.value}`)
const loginLink = computed((): string => `/login?${callbackQuery.value}`)
</script>

<style lang="scss" scoped>
.guest-prompt {
  margin-bottom: 1.5rem;
  padding: 1.5rem;
  text-align: center;
  background: $color-primary-subtle;
  border: 1px solid $color-primary-border;
  border-radius: $radius-xl;

  &__title {
    margin: 0 0 0.5rem;
    font-size: 1.1rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__text {
    margin: 0 0 1.25rem;
    font-size: 0.9rem;
    line-height: 1.5;
    color: $color-text-body;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
  }

  &__btn-primary {
    display: inline-flex;
    align-items: center;
    padding: 0.65rem 1.4rem;
    font-size: 0.9rem;
    text-decoration: none;

    @include button-primary;
  }

  &__btn-secondary {
    display: inline-flex;
    align-items: center;
    padding: 0.65rem 1.4rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 500;
    text-decoration: none;
    color: $color-primary;
    background: $color-surface;
    border: 1.5px solid $color-primary-border;
    border-radius: $radius-md;
    transition: background 0.15s, transform 0.15s;

    &:hover {
      background: $color-primary-subtle;
      transform: translateY(-1px);
    }
  }
}
</style>
