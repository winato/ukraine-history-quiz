import { faker } from '@faker-js/faker'
import { ofetch } from 'ofetch'
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import { mockApiServer } from './msw/server'

// Nuxt provides `$fetch` globally at runtime; here a real ofetch instance stands in for it so
// requests from the generated API client go through the network layer that MSW intercepts.
// Specs that only need a spy still replace it with `vi.stubGlobal('$fetch', ...)`.
globalThis.$fetch = ofetch.create({ baseURL: 'http://localhost' }) as typeof globalThis.$fetch

beforeAll(() => {
  // A request without a mock is a bug in the spec, not something to let through to a real server
  mockApiServer.listen({ onUnhandledRequest: 'error' })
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
