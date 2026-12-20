<template>
  <AuthCard
    title="Вхід до акаунту"
    subtitle="Увійдіть, щоб продовжити тренування"
    submit-label="Увійти"
    pending-label="Входимо…"
    :is-submitting="isSubmitting"
    :error-message="loginError?.message"
    footer-text="Немає акаунту?"
    footer-link-label="Зареєструватись"
    footer-link-to="/register"
    @submit="handleSubmit"
  >
    <FormField
      id="email"
      v-model="formState.email"
      label="Email"
      type="email"
      autocomplete="email"
      placeholder="you@example.com"
    />
    <FormField
      id="password"
      v-model="formState.password"
      label="Пароль"
      type="password"
      autocomplete="current-password"
      placeholder="••••••••"
    />
  </AuthCard>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { LoginFormState, LoginError } from './login.types'

definePageMeta({ auth: false, middleware: 'guest' })

const { signIn } = useAuth()
const router = useRouter()

const formState = ref<LoginFormState>({ email: '', password: '' })
const loginError = ref<LoginError | null>(null)
const isSubmitting = ref(false)

const handleSubmit = async (): Promise<void> => {
  loginError.value = null
  isSubmitting.value = true

  try {
    const signInResult = await signIn('credentials', {
      email: formState.value.email,
      password: formState.value.password,
      redirect: false,
    })

    if (signInResult?.error) {
      loginError.value = { message: signInResult.error }
      return
    }

    router.push('/quiz')
  } catch {
    loginError.value = { message: 'An unexpected error occurred. Please try again.' }
  } finally {
    isSubmitting.value = false
  }
}
</script>
