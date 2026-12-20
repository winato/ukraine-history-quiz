<template>
  <div class="auth-page">
    <div class="auth-page__bg" />

    <div class="auth-page__card">
      <div class="auth-page__header">
        <div class="auth-page__logo">
          <AppLogo />
        </div>
        <h1 class="auth-page__title">Створити акаунт</h1>
        <p class="auth-page__subtitle">Почніть готуватись до НМТ вже сьогодні</p>
      </div>

      <form class="auth-page__form" @submit.prevent="handleRegister">
        <div class="auth-page__field">
          <label for="email" class="auth-page__label">Email</label>
          <input
            id="email"
            v-model="form.email"
            type="email"
            required
            class="auth-page__input"
            placeholder="you@example.com"
          />
        </div>

        <div class="auth-page__field">
          <label for="password" class="auth-page__label">Пароль</label>
          <input
            id="password"
            v-model="form.password"
            type="password"
            required
            minlength="8"
            class="auth-page__input"
            placeholder="мінімум 8 символів"
          />
        </div>

        <div class="auth-page__field">
          <label for="confirmPassword" class="auth-page__label">Підтвердіть пароль</label>
          <input
            id="confirmPassword"
            v-model="form.confirmPassword"
            type="password"
            required
            class="auth-page__input"
            placeholder="••••••••"
          />
        </div>

        <div v-if="errorMessage" class="auth-page__error" role="alert">
          {{ errorMessage }}
        </div>

        <button type="submit" :disabled="isLoading" class="auth-page__btn-primary">
          <span v-if="isLoading">Створюємо акаунт…</span>
          <span v-else>Зареєструватись</span>
        </button>
      </form>

      <p class="auth-page__footer">
        Вже є акаунт?
        <NuxtLink to="/login" class="auth-page__link">Увійти</NuxtLink>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { registerUser } from '~/api/generated/endpoints'
import type { RegisterForm } from './register.types'
import { extractRegisterErrorMessage } from './register.utils'

definePageMeta({ auth: false, middleware: 'guest' })

const form = reactive<RegisterForm>({ email: '', password: '', confirmPassword: '' })
const errorMessage = ref('')
const isLoading = ref(false)

const handleRegister = async (): Promise<void> => {
  errorMessage.value = ''

  if (form.password !== form.confirmPassword) {
    errorMessage.value = 'Паролі не співпадають'
    return
  }

  isLoading.value = true

  try {
    await registerUser({ email: form.email, password: form.password })
    await navigateTo('/login')
  } catch (fetchError: unknown) {
    errorMessage.value = extractRegisterErrorMessage(fetchError)
  } finally {
    isLoading.value = false
  }
}
</script>

<style lang="scss" scoped>
.auth-page {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1.5rem;

  @include page-shell;

  &__bg {
    @include page-glow($bg-radial-blue-strong, $bg-radial-yellow-strong);
  }

  &__card {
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

  &__field {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  &__label {
    font-size: 0.85rem;
    font-weight: 500;
    color: $color-text-body;
  }

  &__input {
    padding: 0.65rem 0.875rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    color: $color-text-primary;
    background: $color-surface;
    border: 1.5px solid $color-border;
    border-radius: $radius-md;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;

    &::placeholder {
      color: $color-text-muted;
    }

    &:focus {
      border-color: $color-primary-light;
      box-shadow: $shadow-focus;
    }
  }

  &__error {
    padding: 0.65rem 0.875rem;
    font-size: 0.85rem;
    border-radius: $radius-md;

    @include alert-error;
  }

  &__btn-primary {
    margin-top: 0.25rem;
    padding: 0.75rem;
    font-size: 0.95rem;

    @include button-primary($disabled-opacity: 0.6);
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
