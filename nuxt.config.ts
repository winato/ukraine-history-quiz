// https://nuxt.com/docs/api/configuration/nuxt-config

// Mock preview (`npm run dev:mocks`). Read at build time on purpose: without the flag the MSW and
// faker code is dropped from the bundle entirely. SSR is off with it, because the service worker
// only exists in the browser and server-side requests would reach the real API and session
const isApiMocksPreview = process.env.NUXT_API_MOCKS === 'true'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  ssr: !isApiMocksPreview,

  modules: ['@sidebase/nuxt-auth', '@nuxt/eslint', '@nuxt/fonts', '@nuxtjs/color-mode'],

  typescript: {
    nodeTsConfig: {
      include: ['../vitest.config.ts'],
      compilerOptions: {
        types: ['node'],
      },
    },
  },

  css: ['~/assets/css/theme.css', '~/assets/css/main.css'],

  // Puts `light` or `dark` on <html> from an inline script, before the first paint. Used through `useTheme`
  colorMode: {
    // The server has to know the choice: with localStorage, hydration applies the system theme for a moment
    storage: 'cookie',
    storageKey: 'uhq-theme',
    cookieAttrs: { sameSite: 'lax' },
    // No cookie until the user picks a theme
    persistOnLoad: false,
    // Elements have color transitions of different lengths; without this they change one after another
    disableTransition: true,
  },

  app: {
    head: {
      htmlAttrs: { lang: 'uk' },
    },
  },

  // Self-hosts Ubuntu (used in main.css) at build time: no render-blocking request to Google Fonts
  fonts: {
    defaults: {
      weights: [300, 400, 500, 700],
      styles: ['normal'],
    },
  },

  vite: {
    define: {
      __API_MOCKS_PREVIEW__: JSON.stringify(isApiMocksPreview),
    },
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "~/assets/scss/_variables.scss" as *; @use "~/assets/scss/_mixins.scss" as *;',
        },
      },
    },
  },

  auth: {
    provider: {
      type: 'authjs',
    },
    globalAppMiddleware: false,
  },

  runtimeConfig: {
    mongodbUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/ukraine-quiz',
    nextauthSecret: process.env.NEXTAUTH_SECRET ?? '',
    // Serves /docs and /_openapi.json outside `nuxt dev`; override with NUXT_API_DOCS=true
    apiDocs: false,
    // Length of a quiz attempt; override with NUXT_QUIZ_DURATION_SECONDS (e2e uses a short one)
    quizDurationSeconds: 600,
    // Length of a full НМТ exam attempt; override with NUXT_EXAM_DURATION_SECONDS (e2e uses a short one)
    examDurationSeconds: 3600,
    public: {},
  },
})
