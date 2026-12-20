import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['app/**/*.spec.ts', 'server/**/*.spec.ts', 'tests/unit/**/*.spec.ts'],
    setupFiles: ['./tests/unit/setup.ts'],
    coverage: {
      reporter: ['text', 'lcov'],
      include: ['app/**', 'server/**', 'shared/**'],
      exclude: ['server/api/auth/**', 'app/api/generated/**'],
    },
  },
  resolve: {
    alias: {
      '#auth': resolve(import.meta.dirname, './tests/unit/stubs/nuxt-auth.ts'),
      '#shared': resolve(import.meta.dirname, './shared'),
      '~~': resolve(import.meta.dirname, '.'),
      '~': resolve(import.meta.dirname, './app'),
      '@': resolve(import.meta.dirname, './app'),
    },
  },
})
