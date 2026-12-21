<template>
  <NuxtLink :to="logoTarget" :class="['app-logo', { 'app-logo--compact-on-phone': props.isCompactOnPhone }]">
    <span class="app-logo__flag">🇺🇦</span>
    <span class="app-logo__brand">Ukraine History Quiz</span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ROUTES } from '~/utils/routes'
import type { AppLogoProps, AppLogoTarget } from './AppLogo.types'

const props = defineProps<AppLogoProps>()

const { status } = useAuth()

// Signed-in users belong on /dashboard; linking them to / would render the landing page before guest middleware redirects
const logoTarget = computed<AppLogoTarget>(() => (status.value === 'authenticated' ? ROUTES.dashboard : ROUTES.landing))
</script>

<style lang="scss" scoped>
.app-logo {
  // Contains the visually hidden brand name
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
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
    white-space: nowrap;
    color: $color-ukraine-blue;
  }

  &--compact-on-phone &__brand {
    @media (max-width: 599px) {
      @include visually-hidden;
    }
  }
}
</style>
