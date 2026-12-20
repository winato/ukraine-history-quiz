import { setupServer } from 'msw/node'
import { createApiMockHandlers } from '~/api/mocks/handlers'

/**
 * MSW server for unit tests, preloaded with the generated contract mocks.
 * Override a response per test with `mockApiServer.use(getListTestAttemptsMockHandler(customData))`.
 */
export const mockApiServer = setupServer(...createApiMockHandlers())
