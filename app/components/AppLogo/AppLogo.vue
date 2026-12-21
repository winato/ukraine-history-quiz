<template>
  <NuxtLink :to="logoTarget" class="app-logo">
    <span class="app-logo__flag">🇺🇦</span>
    <span class="app-logo__brand">Ukraine History Quiz</span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ROUTES } from '~/utils/routes'
import type { AppLogoTarget } from './AppLogo.types'

const { status } = useAuth()

// Signed-in users belong on /dashboard; linking them to / would render the landing page before guest middleware redirects
const logoTarget = computed<AppLogoTarget>(() => (status.value === 'authenticated' ? ROUTES.dashboard : ROUTES.landing))
</script>

<style lang="scss" scoped>
.app-logo {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  text-decoration: none;

  &__flag {
    font-size: 1.5rem;
  }

  &__brand {
    font-size: 1.05rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: $color-ukraine-blue;
  }
}
</style>
