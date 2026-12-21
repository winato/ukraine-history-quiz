<template>
  <AuthCard
    title="Створити акаунт"
    subtitle="Почніть готуватись до НМТ вже сьогодні"
    submit-label="Зареєструватись"
    pending-label="Створюємо акаунт…"
    :is-submitting="isLoading"
    :error-message="errorMessage"
    footer-text="Вже є акаунт?"
    footer-link-label="Увійти"
    :footer-link-to="loginLink"
    @submit="handleRegister"
  >
    <FormField id="email" v-model="form.email" label="Email" type="email" placeholder="you@example.com" />
    <FormField
      id="password"
      v-model="form.password"
      label="Пароль"
      type="password"
      :minlength="8"
      placeholder="мінімум 8 символів"
    />
    <FormField
      id="confirmPassword"
      v-model="form.confirmPassword"
      label="Підтвердіть пароль"
      type="password"
      placeholder="••••••••"
    />
  </AuthCard>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { registerUser } from '~/api/generated/endpoints'
import { withCallbackUrl } from '~/utils/callback-url'
import { ROUTES } from '~/utils/routes'
import type { RegisterForm } from './register.types'
import { extractRegisterErrorMessage } from './register.utils'

definePageMeta({ auth: false, middleware: 'guest', title: 'Реєстрація' })

const route = useRoute()
const loginLink = withCallbackUrl(ROUTES.login, route.query.callbackUrl)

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
    await navigateTo(loginLink)
  } catch (fetchError: unknown) {
    errorMessage.value = extractRegisterErrorMessage(fetchError)
  } finally {
    isLoading.value = false
  }
}
</script>
