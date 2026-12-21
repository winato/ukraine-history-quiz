<template>
  <div class="auth-card">
    <div class="auth-card__bg" />

    <div class="auth-card__theme">
      <ThemeSwitcher />
    </div>

    <div class="auth-card__panel">
      <div class="auth-card__header">
        <div class="auth-card__logo">
          <AppLogo />
        </div>
        <h1 class="auth-card__title">{{ props.title }}</h1>
        <p class="auth-card__subtitle">{{ props.subtitle }}</p>
      </div>

      <form class="auth-card__form" @submit.prevent="emit('submit')">
        <slot />

        <div v-if="props.errorMessage" class="auth-card__error" role="alert">
          {{ props.errorMessage }}
        </div>

        <AppButton type="submit" size="lg" :is-disabled="props.isSubmitting" class="auth-card__submit">
          {{ submitButtonLabel }}
        </AppButton>
      </form>

      <p class="auth-card__footer">
        {{ props.footerText }}
        <NuxtLink :to="props.footerLinkTo" class="auth-card__link">{{ props.footerLinkLabel }}</NuxtLink>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AuthCardEmits, AuthCardProps } from './AuthCard.types'

const props = defineProps<AuthCardProps>()
const emit = defineEmits<AuthCardEmits>()

const submitButtonLabel = computed((): string => (props.isSubmitting ? props.pendingLabel : props.submitLabel))
</script>

<style lang="scss" scoped>
.auth-card {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1.5rem;

  @include page-shell;

  &__bg {
    @include page-glow($bg-radial-blue-strong, $bg-radial-yellow-strong);
  }

  &__theme {
    position: absolute;
    top: 0.5rem;
    right: 1.5rem;
    z-index: 10;
  }

  &__panel {
    position: relative;
    width: 100%;
    max-width: 420px;
    padding: 2.5rem;
    background: $color-surface;
    border-radius: $radius-xl;
    box-shadow: $shadow-md;
  }

  &__header {
    margin-bottom: 2rem;
    text-align: center;
  }

  &__logo {
    margin-bottom: 1.25rem;
  }

  &__title {
    margin: 0 0 0.25rem;
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: $color-text-primary;
  }

  &__subtitle {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 300;
    color: $color-text-secondary;
  }

  &__form {
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }

  &__error {
    padding: 0.65rem 0.875rem;
    font-size: 0.85rem;
    border-radius: $radius-md;

    @include alert-error;
  }

  &__submit {
    margin-top: 0.25rem;
  }

  &__footer {
    margin: 1.5rem 0 0;
    font-size: 0.875rem;
    text-align: center;
    color: $color-text-secondary;
  }

  &__link {
    font-weight: 500;
    text-decoration: none;
    color: $color-primary;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
