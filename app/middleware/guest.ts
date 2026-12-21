import { ROUTES } from '~/utils/routes'

// Runs before the page renders (client navigation and SSR), so signed-in users never see guest-only pages
export default defineNuxtRouteMiddleware(() => {
  const { status } = useAuth()

  if (status.value === 'authenticated') {
    return navigateTo(ROUTES.dashboard)
  }
})
