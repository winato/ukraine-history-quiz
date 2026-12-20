// https://nuxt.com/docs/api/configuration/nuxt-config

// Mock preview (`npm run dev:mocks`). Read at build time on purpose: without the flag the MSW and
// faker code is dropped from the bundle entirely. SSR is off with it, because the service worker
// only exists in the browser and server-side requests would reach the real API and session
const isApiMocksPreview = process.env.NUXT_API_MOCKS === 'true'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  ssr: !isApiMocksPreview,

  modules: ['@sidebase/nuxt-auth'],

  typescript: {
    nodeTsConfig: {
      include: ['../vitest.config.ts'],
      compilerOptions: {
        types: ['node'],
      },
    },
  },

  css: ['~/assets/css/main.css'],

  app: {
    head: {
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Ubuntu:wght@300;400;500;700&display=swap',
        },
      ],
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
    public: {},
  },
})
