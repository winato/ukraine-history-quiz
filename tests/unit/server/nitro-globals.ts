import { vi } from 'vitest'

interface HttpErrorInput {
  readonly statusCode: number
  readonly statusMessage: string
}

/** Nitro auto-imports the handlers use, as spies; import this module before the handler. */
export const nitroGlobals = {
  getQuery: vi.fn(() => ({})),
  // No guest cookie by default; a spec sets a sealed value and makes `unsealSession` resolve it
  getCookie: vi.fn((): string | undefined => undefined),
  unsealSession: vi.fn(async (): Promise<{ data: Record<string, unknown> }> => {
    throw new Error('unsealSession: no guest session configured')
  }),
  guestSessionUpdate: vi.fn(async (): Promise<void> => undefined),
  useSession: vi.fn(),
  deleteCookie: vi.fn(),
  getRequestIP: vi.fn((): string | undefined => '203.0.113.1'),
  getRouterParams: vi.fn(),
  readBody: vi.fn(),
  setResponseStatus: vi.fn(),
  useRuntimeConfig: vi.fn(() => ({ quizDurationSeconds: 600, examDurationSeconds: 3600 })),
}

nitroGlobals.useSession.mockImplementation(async () => ({ update: nitroGlobals.guestSessionUpdate }))

vi.stubGlobal('defineEventHandler', <Handler>(handler: Handler): Handler => handler)
vi.stubGlobal('createError', (errorInput: HttpErrorInput) =>
  Object.assign(new Error(errorInput.statusMessage), errorInput),
)
vi.stubGlobal('getQuery', nitroGlobals.getQuery)
vi.stubGlobal('getRouterParams', nitroGlobals.getRouterParams)
vi.stubGlobal('readBody', nitroGlobals.readBody)
vi.stubGlobal('setResponseStatus', nitroGlobals.setResponseStatus)
vi.stubGlobal('useRuntimeConfig', nitroGlobals.useRuntimeConfig)
vi.stubGlobal('getCookie', nitroGlobals.getCookie)
vi.stubGlobal('unsealSession', nitroGlobals.unsealSession)
vi.stubGlobal('useSession', nitroGlobals.useSession)
vi.stubGlobal('deleteCookie', nitroGlobals.deleteCookie)
vi.stubGlobal('getRequestIP', nitroGlobals.getRequestIP)
