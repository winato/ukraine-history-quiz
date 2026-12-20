// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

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
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "~/assets/scss/_variables.scss" as *;',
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
    public: {},
  },
})
