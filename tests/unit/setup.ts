import { faker } from '@faker-js/faker'
import { config } from '@vue/test-utils'
import { ofetch } from 'ofetch'
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import AppButton from '~/components/AppButton/AppButton.vue'
import AppHeader from '~/components/AppHeader/AppHeader.vue'
import AppPage from '~/components/AppPage/AppPage.vue'
import OptionLetter from '~/components/OptionLetter/OptionLetter.vue'
import RetryButton from '~/components/RetryButton/RetryButton.vue'
import ThemeSwitcher from '~/components/ThemeSwitcher/ThemeSwitcher.vue'
import { mockApiServer } from './msw/server'

// Nuxt auto-imports components; the base ones are used nearly everywhere, so specs don't have to register them
config.global.components = { AppButton, AppHeader, AppPage, OptionLetter, RetryButton, ThemeSwitcher }

// Also a Nuxt global: a plain link, so specs can check `href`. Specs that check the props use `RouterLinkStub` instead
config.global.stubs = {
  ...config.global.stubs,
  NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
}

// Auto-imported from @nuxtjs/color-mode; every page renders the theme switcher in its header
Object.assign(globalThis, { useColorMode: () => ({ preference: 'system', value: 'light' }) })

// Nuxt provides `$fetch` globally at runtime; here a real ofetch instance stands in for it so
// requests from the generated API client go through the network layer that MSW intercepts.
// Specs that only need a spy still replace it with `vi.stubGlobal('$fetch', ...)`.
Object.assign(globalThis, { $fetch: ofetch.create({ baseURL: 'http://localhost' }) })

beforeAll(() => {
  // A request without a mock is a bug in the spec, not something to let through to a real server
  mockApiServer.listen({ onUnhandledFrame: 'error' })
})

beforeEach(() => {
  // Generated mocks use faker; a fixed seed keeps their data identical across runs
  faker.seed(20_260_115)
})

afterEach(() => {
  mockApiServer.resetHandlers()
})

afterAll(() => {
  mockApiServer.close()
})
