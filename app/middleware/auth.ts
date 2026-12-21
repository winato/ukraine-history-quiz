import { useIsGuest } from '~/composables/useIsGuest'
import { ROUTES } from '~/utils/routes'

export default defineNuxtRouteMiddleware(() => {
  const isGuest = useIsGuest()

  if (isGuest.value) {
    return navigateTo(ROUTES.login)
  }
})
