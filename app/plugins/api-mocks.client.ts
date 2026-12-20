// Mock preview (`npm run dev:mocks`): every API call is answered by MSW with contract-generated data,
// so the UI runs without MongoDB or a real account
export default defineNuxtPlugin({
  name: 'api-mocks',
  // Must start before nuxt-auth's plugin requests the session on startup
  enforce: 'pre',
  setup: async (): Promise<void> => {
    // A build-time constant (see nuxt.config): when false, this branch and the MSW chunk are removed
    if (!__API_MOCKS_PREVIEW__) return

    const { startApiMockWorker } = await import('~/api/mocks/browser')
    await startApiMockWorker(useRuntimeConfig().app.baseURL)
  },
})
