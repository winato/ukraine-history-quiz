import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['tests/unit/**/*.test.ts', 'app/**/*.spec.ts'],
    coverage: {
      reporter: ['text', 'lcov'],
      include: ['app/**', 'server/**'],
      exclude: ['server/api/auth/**'],
    },
  },
  resolve: {
    alias: {
      '~~': resolve(import.meta.dirname, '.'),
      '~': resolve(import.meta.dirname, './app'),
      '@': resolve(import.meta.dirname, './app'),
    },
  },
})
