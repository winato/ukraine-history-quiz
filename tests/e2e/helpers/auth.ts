import { expect } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'

export interface TestCredentials {
  readonly email: string
  readonly password: string
}

const DEFAULT_PASSWORD = 'testpassword123'

/**
 * Interacting before Nuxt hydrates a form triggers a native submit instead of the Vue handler,
 * so form tests wait for the client bundle and auth requests to settle first.
 */
export const gotoHydrated = async (page: Page, path: string): Promise<void> => {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
}

/** Unique per call so parallel tests never collide on the unique email index. */
export const createTestCredentials = (): TestCredentials => ({
  email: `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`,
  password: DEFAULT_PASSWORD,
})

/** Creates a user through the API, skipping the register UI when it is not under test. */
export const registerViaApi = async (request: APIRequestContext): Promise<TestCredentials> => {
  const credentials = createTestCredentials()
  const registerResponse = await request.post('/api/auth/register', { data: credentials })
  expect(registerResponse.ok()).toBe(true)
  return credentials
}

/** Logs in through the login form and waits until the dashboard is reached. */
export const loginViaUi = async (page: Page, credentials: TestCredentials): Promise<void> => {
  await gotoHydrated(page, '/login')
  await page.getByLabel('Email').fill(credentials.email)
  await page.getByLabel('Пароль').fill(credentials.password)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await expect(page).toHaveURL('/dashboard')
}
