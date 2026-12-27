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
import { toSafeCallbackPath, withCallbackUrl } from '~/utils/callback-url'
import { ROUTES } from '~/utils/routes'
import type { RegisterForm } from './register.types'
import { extractRegisterErrorMessage } from './register.utils'

definePageMeta({ auth: false, middleware: 'guest', title: 'Реєстрація' })

const { signIn } = useAuth()
const route = useRoute()
const loginLink = withCallbackUrl(ROUTES.login, route.query.callbackUrl)

const form = reactive<RegisterForm>({ email: '', password: '', confirmPassword: '' })
const errorMessage = ref('')
const isLoading = ref(false)

// Resolves to the registration error to show, or null once the account exists
const registerAccount = async (): Promise<string | null> => {
  try {
    await registerUser({ email: form.email, password: form.password })
    return null
  } catch (registerError: unknown) {
    return extractRegisterErrorMessage(registerError)
  }
}

const signInAfterRegister = async (): Promise<boolean> => {
  try {
    const signInResult = await signIn('credentials', {
      email: form.email,
      password: form.password,
      redirect: false,
    })
    return !signInResult?.error
  } catch {
    return false
  }
}

const handleRegister = async (): Promise<void> => {
  errorMessage.value = ''

  if (form.password !== form.confirmPassword) {
    errorMessage.value = 'Паролі не співпадають'
    return
  }

  isLoading.value = true
  const registerErrorMessage = await registerAccount()

  if (registerErrorMessage) {
    errorMessage.value = registerErrorMessage
    isLoading.value = false
    return
  }

  const isSignedIn = await signInAfterRegister()
  isLoading.value = false
  // The account already exists, so a failed sign-in isn't a registration error: resubmitting the form
  // would only answer "email already registered". The login page lets the user retry instead
  await navigateTo(isSignedIn ? toSafeCallbackPath(route.query.callbackUrl) : loginLink)
}
</script>
