<template>
  <div class="auth-page">
    <div class="auth-page__bg" />

    <div class="auth-page__card">
      <div class="auth-page__header">
        <NuxtLink to="/" class="auth-page__logo">
          <span class="auth-page__flag">🇺🇦</span>
          <span class="auth-page__brand">Ukraine History Quiz</span>
        </NuxtLink>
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
import type { RegisterForm } from './register.types'
import { extractRegisterErrorMessage } from './register.utils'

definePageMeta({ auth: false })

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
    await $fetch('/api/auth/register', {
      method: 'POST',
      body: { email: form.email, password: form.password },
    })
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
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 1.5rem;
  background: linear-gradient(135deg, #eff6ff 0%, #fefce8 50%, #eff6ff 100%);

  &__bg {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 20% 50%, rgba(59, 130, 246, 0.08) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(234, 179, 8, 0.1) 0%, transparent 50%);
    pointer-events: none;
  }

  &__card {
    position: relative;
    width: 100%;
    max-width: 420px;
    padding: 2.5rem;
    background: #fff;
    border-radius: 1.25rem;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.05);
  }

  &__header {
    margin-bottom: 2rem;
    text-align: center;
  }

  &__logo {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1.25rem;
    text-decoration: none;
  }

  &__flag {
    font-size: 1.5rem;
  }

  &__brand {
    font-size: 1rem;
    font-weight: 700;
    color: #1e40af;
  }

  &__title {
    margin: 0 0 0.25rem;
    font-size: 1.5rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: #111827;
  }

  &__subtitle {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 300;
    color: #6b7280;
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
    color: #374151;
  }

  &__input {
    padding: 0.65rem 0.875rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.9rem;
    color: #111827;
    background: #fff;
    border: 1.5px solid #e5e7eb;
    border-radius: 0.6rem;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;

    &::placeholder {
      color: #9ca3af;
    }

    &:focus {
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
    }
  }

  &__error {
    padding: 0.65rem 0.875rem;
    font-size: 0.85rem;
    color: #dc2626;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 0.6rem;
  }

  &__btn-primary {
    margin-top: 0.25rem;
    padding: 0.75rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.95rem;
    font-weight: 500;
    color: #fff;
    background: #1d4ed8;
    border: none;
    border-radius: 0.6rem;
    box-shadow: 0 4px 14px rgba(29, 78, 216, 0.3);
    cursor: pointer;
    transition: background 0.15s, transform 0.15s, box-shadow 0.15s;

    &:hover:not(:disabled) {
      background: #1e40af;
      box-shadow: 0 6px 18px rgba(29, 78, 216, 0.4);
      transform: translateY(-1px);
    }

    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  }

  &__footer {
    margin: 1.5rem 0 0;
    font-size: 0.875rem;
    text-align: center;
    color: #6b7280;
  }

  &__link {
    font-weight: 500;
    color: #1d4ed8;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
