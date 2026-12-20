import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

// Interacting before Nuxt hydrates the form triggers a native submit instead of signIn(),
// so form tests wait for the client bundle and auth requests to settle first
const gotoHydrated = async (page: Page, path: string): Promise<void> => {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
}

test.describe('Login page', () => {
  test('shows login form on /login', async ({ page }) => {
    await page.goto('/login')

    await expect(page.getByRole('heading', { name: 'Вхід до акаунту' })).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByLabel('Пароль')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Увійти' })).toBeVisible()
  })

  test('redirects unauthenticated users from /quiz to /login', async ({ page }) => {
    await page.goto('/quiz')
    await expect(page).toHaveURL('/login')
  })

  test('shows error message with invalid credentials', async ({ page }) => {
    await gotoHydrated(page, '/login')

    await page.getByLabel('Email').fill('nonexistent@example.com')
    await page.getByLabel('Пароль').fill('wrongpassword')
    await page.getByRole('button', { name: 'Увійти' }).click()

    await expect(page.getByRole('alert')).toBeVisible()
  })

  test('redirects to /quiz after successful login', async ({ page, request }) => {
    // A unique user per run keeps the test independent of DB state left by previous runs
    const testUserEmail = `e2e-${Date.now()}@example.com`
    const testUserPassword = 'testpassword123'

    const registerResponse = await request.post('/api/auth/register', {
      data: { email: testUserEmail, password: testUserPassword },
    })
    expect(registerResponse.ok()).toBe(true)

    await gotoHydrated(page, '/login')
    await page.getByLabel('Email').fill(testUserEmail)
    await page.getByLabel('Пароль').fill(testUserPassword)
    await page.getByRole('button', { name: 'Увійти' }).click()

    await expect(page).toHaveURL('/quiz')
  })
})
