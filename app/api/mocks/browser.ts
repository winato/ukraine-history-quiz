import { setupWorker } from 'msw/browser'
import { createAuthSessionMockHandlers } from './auth-session'
import { createApiMockHandlers } from './handlers'

/** Starts the MSW service worker that answers API and auth requests with generated mock data. */
export const startApiMockWorker = async (): Promise<void> => {
  const mockWorker = setupWorker(...createAuthSessionMockHandlers(), ...createApiMockHandlers())
  await mockWorker.start({
    // Pages, assets and Vite HMR requests must still reach the dev server
    onUnhandledFrame: 'bypass',
  })
}
