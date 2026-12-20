<template>
  <div class="dashboard">
    <div class="dashboard__bg" />

    <AppHeader max-width="1080px">
      <template #left>
        <AppLogo />
      </template>
      <template #right>
        <div v-if="isGuest" class="dashboard__user">
          <NuxtLink :to="loginLink" class="dashboard__header-btn">Увійти</NuxtLink>
        </div>
        <div v-else class="dashboard__user">
          <span class="dashboard__email">{{ session?.user?.email }}</span>
          <button type="button" class="dashboard__header-btn" @click="handleSignOut">Вийти</button>
        </div>
      </template>
    </AppHeader>

    <main class="dashboard__main">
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
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useMistakesSummary } from '~/composables/useQuiz'
import { withCallbackUrl } from '~/pages/login/login.utils'
import type { ModeCardEntry } from './dashboard.types'
import { buildModeCards } from './dashboard.utils'

definePageMeta({ middleware: 'auth-or-guest', title: 'Режими тренування' })

const DASHBOARD_PATH = '/dashboard'

const { status, signOut, data: session } = useAuth()

const isGuest = computed((): boolean => status.value === 'unauthenticated')
const loginLink = withCallbackUrl('/login', DASHBOARD_PATH)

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
  await signOut({ callbackUrl: '/login' })
}
</script>

<style lang="scss" scoped>
.dashboard {
  @include page-shell;

  &__bg {
    @include page-glow;
  }

  &__user {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  &__email {
    font-size: 0.85rem;
    color: $color-text-secondary;
  }

  &__header-btn {
    padding: 0.4rem 0.9rem;
    font-family: $font-primary;
    font-size: 0.85rem;
    font-weight: 500;
    text-decoration: none;
    color: $color-text-body;
    background: $color-surface;
    border: 1.5px solid $color-border;
    border-radius: $radius-sm;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:hover {
      background: $color-surface-hover;
      border-color: $color-border-dark;
    }
  }

  &__main {
    position: relative;
    max-width: 1080px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem;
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
