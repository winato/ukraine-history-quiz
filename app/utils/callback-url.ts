import { ROUTES } from '~/utils/routes'

// callbackUrl comes from the query string, so only same-origin paths are followed: "//host" and "/\host"
// are protocol-relative and would send the user to another site
const isSafeCallbackPath = (callbackUrl: unknown): callbackUrl is string =>
  typeof callbackUrl === 'string' && callbackUrl.startsWith('/') && !/^\/[/\\]/.test(callbackUrl)

/** Where to go after signing in: the callback path if it is safe to follow, otherwise the dashboard. */
export const toSafeCallbackPath = (callbackUrl: unknown): string =>
  isSafeCallbackPath(callbackUrl) ? callbackUrl : ROUTES.dashboard

/** Link to /login or /register that returns to `callbackUrl` afterwards; an unsafe one is dropped. */
export const withCallbackUrl = (path: string, callbackUrl: unknown): string =>
  isSafeCallbackPath(callbackUrl) ? `${path}?callbackUrl=${encodeURIComponent(callbackUrl)}` : path
