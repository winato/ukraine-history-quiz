import { test, expect } from '@playwright/test'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'

test.describe('Login', () => {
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
    await expect(page).toHaveURL('/login')
  })

  test('redirects to /dashboard after successful login and shows the user email', async ({
    page,
    request,
  }) => {
    const credentials = await registerViaApi(request)

    await loginViaUi(page, credentials)

    await expect(page.getByText(credentials.email)).toBeVisible()
  })

  test('redirects an already authenticated user from /login to /dashboard', async ({
    page,
    request,
  }) => {
    const credentials = await registerViaApi(request)
    await loginViaUi(page, credentials)

    await page.goto('/login')

    await expect(page).toHaveURL('/dashboard')
  })
})
