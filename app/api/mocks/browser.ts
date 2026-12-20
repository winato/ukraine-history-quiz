import { setupWorker } from 'msw/browser'
import { createAuthSessionMockHandlers } from './auth-session'
import { createApiMockHandlers } from './handlers'

/**
 * Starts the MSW service worker that answers API and auth requests with generated mock data.
 * `appBaseUrl` is Nuxt's `app.baseURL` (e.g. a PR preview sub-path on GitHub Pages): the worker
 * script is served from there, and its scope (the app's pages) follows from that location.
 */
export const startApiMockWorker = async (appBaseUrl: string): Promise<void> => {
  const mockWorker = setupWorker(
    ...createAuthSessionMockHandlers(appBaseUrl),
    ...createApiMockHandlers(),
  )
  await mockWorker.start({
    serviceWorker: { url: `${appBaseUrl}mockServiceWorker.js` },
    // Pages, assets and Vite HMR requests must still reach the server
    onUnhandledFrame: 'bypass',
  })
}
