const INVALID_CREDENTIALS_MESSAGE = 'Невірний email або пароль'
const GENERIC_LOGIN_ERROR_MESSAGE = 'Не вдалося увійти. Спробуйте ще раз.'

// next-auth reports a failed credentials check as the code `CredentialsSignin`; other codes and
// thrown errors are not meant for users either, so they get a generic message
export const toLoginErrorMessage = (signInErrorCode: string | null): string =>
  signInErrorCode === 'CredentialsSignin' ? INVALID_CREDENTIALS_MESSAGE : GENERIC_LOGIN_ERROR_MESSAGE
