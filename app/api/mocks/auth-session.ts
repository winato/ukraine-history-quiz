import { HttpResponse, http } from 'msw'
import type { RequestHandler } from 'msw'

// next-auth endpoints are not part of the API contract (orval knows nothing about them),
// so the mock preview fakes just enough of them for nuxt-auth's signIn / getSession / signOut

const PREVIEW_USER = {
  id: '665f1c2b9a1e4b0012a3b4c5',
  email: 'preview@example.com',
  name: null,
} as const

const SESSION_LIFETIME_MS = 24 * 60 * 60 * 1000

// nuxt-auth reloads the page after sign-in/out, so the state lives in sessionStorage, not in memory
const SIGNED_OUT_STORAGE_KEY = 'api-mocks:signed-out'

const isSignedIn = (): boolean => sessionStorage.getItem(SIGNED_OUT_STORAGE_KEY) === null

const toAbsoluteUrl = (requestUrl: string, path: string): string => new URL(path, requestUrl).toString()

/**
 * Auth handlers for the mock preview: the user starts signed in, any credentials sign in again,
 * and signing out lasts until sign-in or until the browser tab is closed.
 *
 * `appBaseUrl` is Nuxt's `app.baseURL`: PR previews are served from a sub-path on GitHub Pages,
 * and nuxt-auth does a full page load to the URL returned after sign-in/out.
 */
export const createAuthSessionMockHandlers = (appBaseUrl: string): Array<RequestHandler> => [
  http.get('*/api/auth/providers', ({ request }) =>
    HttpResponse.json({
      credentials: {
        id: 'credentials',
        name: 'Credentials',
        type: 'credentials',
        signinUrl: toAbsoluteUrl(request.url, '/api/auth/signin/credentials'),
        callbackUrl: toAbsoluteUrl(request.url, '/api/auth/callback/credentials'),
      },
    }),
  ),
  http.get('*/api/auth/csrf', () => HttpResponse.json({ csrfToken: 'mock-preview-csrf-token' })),
  http.get('*/api/auth/session', () =>
    HttpResponse.json(
      isSignedIn()
        ? { user: PREVIEW_USER, expires: new Date(Date.now() + SESSION_LIFETIME_MS).toISOString() }
        : {},
    ),
  ),
  http.post('*/api/auth/callback/credentials', ({ request }) => {
    sessionStorage.removeItem(SIGNED_OUT_STORAGE_KEY)
    return HttpResponse.json({ url: toAbsoluteUrl(request.url, `${appBaseUrl}quiz`) })
  }),
  http.post('*/api/auth/signout', ({ request }) => {
    sessionStorage.setItem(SIGNED_OUT_STORAGE_KEY, 'true')
    return HttpResponse.json({ url: toAbsoluteUrl(request.url, `${appBaseUrl}login`) })
  }),
]
