<template>
  <AuthCard
    title="Вхід до акаунту"
    subtitle="Увійдіть, щоб продовжити тренування"
    submit-label="Увійти"
    pending-label="Входимо…"
    :is-submitting="isSubmitting"
    :error-message="loginErrorMessage"
    footer-text="Немає акаунту?"
    footer-link-label="Зареєструватись"
    :footer-link-to="registerLink"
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
import { toSafeCallbackPath, withCallbackUrl } from '~/utils/callback-url'
import { ROUTES } from '~/utils/routes'
import type { LoginFormState } from './login.types'
import { toLoginErrorMessage } from './login.utils'

definePageMeta({ auth: false, middleware: 'guest', title: 'Вхід' })

const { signIn } = useAuth()
const route = useRoute()

const registerLink = withCallbackUrl(ROUTES.register, route.query.callbackUrl)

const formState = ref<LoginFormState>({ email: '', password: '' })
const loginErrorMessage = ref<string | null>(null)
const isSubmitting = ref(false)

// Resolves to the message to show, or null on success. Navigation stays outside, so a failed
// redirect after a successful sign-in isn't reported as a login error
const signInWithCredentials = async (): Promise<string | null> => {
  try {
    const signInResult = await signIn('credentials', {
      email: formState.value.email,
      password: formState.value.password,
      redirect: false,
    })
    return signInResult?.error ? toLoginErrorMessage(signInResult.error) : null
  } catch {
    return toLoginErrorMessage(null)
  }
}

const handleSubmit = async (): Promise<void> => {
  loginErrorMessage.value = null
  isSubmitting.value = true
  const signInErrorMessage = await signInWithCredentials()
  isSubmitting.value = false

  if (signInErrorMessage) {
    loginErrorMessage.value = signInErrorMessage
    return
  }
  await navigateTo(toSafeCallbackPath(route.query.callbackUrl))
}
</script>
