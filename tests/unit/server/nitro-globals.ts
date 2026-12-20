import { vi } from 'vitest'

interface HttpErrorInput {
  readonly statusCode: number
  readonly statusMessage: string
}

/** Nitro auto-imports the handlers use, as spies; import this module before the handler. */
export const nitroGlobals = {
  getRouterParams: vi.fn(),
  readBody: vi.fn(),
  setResponseStatus: vi.fn(),
  useRuntimeConfig: vi.fn(() => ({ quizDurationSeconds: 600 })),
}

vi.stubGlobal('defineEventHandler', <Handler>(handler: Handler): Handler => handler)
vi.stubGlobal('createError', (errorInput: HttpErrorInput) =>
  Object.assign(new Error(errorInput.statusMessage), errorInput),
)
vi.stubGlobal('getRouterParams', nitroGlobals.getRouterParams)
vi.stubGlobal('readBody', nitroGlobals.readBody)
vi.stubGlobal('setResponseStatus', nitroGlobals.setResponseStatus)
vi.stubGlobal('useRuntimeConfig', nitroGlobals.useRuntimeConfig)
