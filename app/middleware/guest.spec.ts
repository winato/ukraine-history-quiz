import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

const authStatus = ref('unauthenticated')
const mockNavigateTo = vi.fn((path: string): string => `redirect:${path}`)

vi.stubGlobal('defineNuxtRouteMiddleware', <Middleware>(middleware: Middleware): Middleware => middleware)
vi.stubGlobal('useAuth', () => ({ status: authStatus }))
vi.stubGlobal('navigateTo', mockNavigateTo)

const { default: guestMiddleware } = await import('./guest')

// The middleware ignores its route arguments; any route will do
const targetRoute = { path: '/' } as RouteLocationNormalized
const runGuestMiddleware = (): ReturnType<typeof guestMiddleware> => guestMiddleware(targetRoute, targetRoute)

describe('guest middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authStatus.value = 'unauthenticated'
  })

  it('redirects an authenticated user to /dashboard', () => {
    authStatus.value = 'authenticated'
    expect(runGuestMiddleware()).toBe('redirect:/dashboard')
    expect(mockNavigateTo).toHaveBeenCalledWith('/dashboard')
  })

  it('lets an unauthenticated user through', () => {
    expect(runGuestMiddleware()).toBeUndefined()
    expect(mockNavigateTo).not.toHaveBeenCalled()
  })

  it('lets the user through while the session is loading', () => {
    authStatus.value = 'loading'
    expect(runGuestMiddleware()).toBeUndefined()
    expect(mockNavigateTo).not.toHaveBeenCalled()
  })
})
