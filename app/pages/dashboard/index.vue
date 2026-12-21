<template>
  <AppPage>
    <template #header-left>
      <AppLogo is-compact-on-phone />
    </template>
    <template #header-right>
      <AppButton v-if="isGuest" variant="neutral" size="sm" :to="loginLink">Увійти</AppButton>
      <template v-else>
        <span class="dashboard__email">{{ session?.user?.email }}</span>
        <AppButton variant="neutral" size="sm" @click="handleSignOut">Вийти</AppButton>
      </template>
    </template>

    <h1 class="dashboard__title">Як будемо тренуватися?</h1>
    <p class="dashboard__intro">Оберіть режим: повний тест НМТ, швидкий квіз або роботу над помилками.</p>

    <ul class="dashboard__cards">
      <li v-for="card in modeCards" :key="card.mode">
        <ModeCard
          :title="card.title"
          :description="card.description"
          :facts="card.facts"
          :cta-label="card.ctaLabel"
          :to="card.to"
          :image-src="card.imageSrc"
          :is-disabled="card.isDisabled"
          :hint="card.hint"
        />
      </li>
    </ul>
  </AppPage>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useIsGuest } from '~/composables/useIsGuest'
import { useMistakesSummary } from '~/composables/useQuiz'
import { withCallbackUrl } from '~/utils/callback-url'
import { ROUTES } from '~/utils/routes'
import type { ModeCardEntry } from './dashboard.types'
import { buildModeCards } from './dashboard.utils'

definePageMeta({ middleware: 'auth-or-guest', title: 'Режими тренування' })

const { signOut, data: session } = useAuth()

const isGuest = useIsGuest()
const loginLink = withCallbackUrl(ROUTES.login, ROUTES.dashboard)

const { data: mistakesSummary, isError: hasMistakesSummaryFailed } = useMistakesSummary(() => !isGuest.value)

const modeCards = computed(
  (): ReadonlyArray<ModeCardEntry> =>
    buildModeCards({
      isGuest: isGuest.value,
      mistakeCount: mistakesSummary.value?.count,
      hasMistakesLoadFailed: hasMistakesSummaryFailed.value,
    }),
)

const handleSignOut = async (): Promise<void> => {
  await signOut({ callbackUrl: ROUTES.login })
}
</script>

<style lang="scss" scoped>
.dashboard {
  &__email {
    // Gives way first on a phone, so the buttons after it stay on the screen
    overflow: hidden;
    min-width: 0;
    font-size: 0.85rem;
    white-space: nowrap;
    color: $color-text-secondary;
    text-overflow: ellipsis;
  }

  &__title {
    margin: 0 0 0.5rem;
    font-size: 1.75rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: $color-text-primary;
  }

  &__intro {
    max-width: 40rem;
    margin: 0 0 2rem;
    font-size: 0.95rem;
    line-height: 1.6;
    color: $color-text-body;
  }

  &__cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
    gap: 1.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
}
</style>
