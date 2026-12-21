<template>
  <section class="guest-prompt" aria-labelledby="guest-prompt-title">
    <h2 id="guest-prompt-title" class="guest-prompt__title">{{ props.title }}</h2>
    <p class="guest-prompt__text">{{ props.text }}</p>
    <div class="guest-prompt__actions">
      <AppButton :to="registerLink">Зареєструватись</AppButton>
      <AppButton variant="secondary" :to="loginLink">Увійти</AppButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { withCallbackUrl } from '~/utils/callback-url'
import { ROUTES } from '~/utils/routes'
import type { GuestRegisterPromptProps } from './GuestRegisterPrompt.types'

const props = defineProps<GuestRegisterPromptProps>()

const registerLink = computed((): string => withCallbackUrl(ROUTES.register, props.callbackPath))
const loginLink = computed((): string => withCallbackUrl(ROUTES.login, props.callbackPath))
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
}
</style>
