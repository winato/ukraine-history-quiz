const INVALID_CREDENTIALS_MESSAGE = 'Невірний email або пароль'
const GENERIC_LOGIN_ERROR_MESSAGE = 'Не вдалося увійти. Спробуйте ще раз.'

// next-auth reports a failed credentials check as the code `CredentialsSignin`; other codes and
// thrown errors are not meant for users either, so they get a generic message
export const toLoginErrorMessage = (signInErrorCode: string | null): string =>
  signInErrorCode === 'CredentialsSignin' ? INVALID_CREDENTIALS_MESSAGE : GENERIC_LOGIN_ERROR_MESSAGE

const DEFAULT_AFTER_LOGIN_PATH = '/dashboard'

// callbackUrl comes from the query string, so only same-origin paths are followed: "//host" and "/\host"
// are protocol-relative and would send the user to another site
const isSafeCallbackPath = (callbackUrl: unknown): callbackUrl is string =>
  typeof callbackUrl === 'string' && callbackUrl.startsWith('/') && !/^\/[/\\]/.test(callbackUrl)

export const toSafeCallbackPath = (callbackUrl: unknown): string =>
  isSafeCallbackPath(callbackUrl) ? callbackUrl : DEFAULT_AFTER_LOGIN_PATH

// Keeps a valid callbackUrl when moving between /login and /register
export const withCallbackUrl = (path: string, callbackUrl: unknown): string =>
  isSafeCallbackPath(callbackUrl) ? `${path}?callbackUrl=${encodeURIComponent(callbackUrl)}` : path
