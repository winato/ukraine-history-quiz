import { test, expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { createTestCredentials, gotoHydrated, registerViaApi } from './helpers/auth'
import type { TestCredentials } from './helpers/auth'

const fillRegisterForm = async (
  page: Page,
  credentials: TestCredentials,
  confirmPassword: string = credentials.password,
): Promise<void> => {
  await page.getByLabel('Email').fill(credentials.email)
  await page.getByLabel('Пароль', { exact: true }).fill(credentials.password)
  await page.getByLabel('Підтвердіть пароль').fill(confirmPassword)
}

const submitButton = (page: Page): Locator => page.getByRole('button', { name: 'Зареєструватись' })

test.describe('Register', () => {
  test('shows register form and links to login', async ({ page }) => {
    await gotoHydrated(page, '/register')

    await expect(page.getByRole('heading', { name: 'Створити акаунт' })).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByLabel('Пароль', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Підтвердіть пароль')).toBeVisible()

    await page.getByRole('link', { name: 'Увійти' }).click()
    await expect(page).toHaveURL('/login')
  })

  test('registers a new user and signs them in straight away', async ({ page }) => {
    await gotoHydrated(page, '/register')

    await fillRegisterForm(page, createTestCredentials())
    await submitButton(page).click()

    await expect(page).toHaveURL('/dashboard')
    await expect(page.getByRole('button', { name: 'Вийти' })).toBeVisible()
  })

  test('returns to the callbackUrl after registration', async ({ page }) => {
    await gotoHydrated(page, `/register?callbackUrl=${encodeURIComponent('/quiz')}`)

    await fillRegisterForm(page, createTestCredentials())
    await submitButton(page).click()

    await expect(page).toHaveURL('/quiz')
  })

  test('shows an error when passwords do not match', async ({ page }) => {
    await gotoHydrated(page, '/register')

    await fillRegisterForm(page, createTestCredentials(), 'differentpassword123')
    await submitButton(page).click()

    await expect(page.getByRole('alert')).toHaveText('Паролі не співпадають')
    await expect(page).toHaveURL('/register')
  })

  test('shows an error when the email is already registered', async ({ page, request }) => {
    const existingCredentials = await registerViaApi(request)
    await gotoHydrated(page, '/register')

    await fillRegisterForm(page, existingCredentials)
    await submitButton(page).click()

    await expect(page.getByRole('alert')).toHaveText('Email already registered')
    await expect(page).toHaveURL('/register')
  })

  test('blocks a password shorter than 8 characters without sending a request', async ({
    page,
  }) => {
    const registerRequests: Array<string> = []
    page.on('request', (outgoingRequest) => {
      if (outgoingRequest.url().includes('/api/auth/register')) {
        registerRequests.push(outgoingRequest.url())
      }
    })
    await gotoHydrated(page, '/register')

    await fillRegisterForm(page, { ...createTestCredentials(), password: 'short' })
    await submitButton(page).click()

    const isPasswordValid = await page
      .getByLabel('Пароль', { exact: true })
      .evaluate((passwordInput: HTMLInputElement) => passwordInput.validity.valid)
    expect(isPasswordValid).toBe(false)
    await expect(page).toHaveURL('/register')
    expect(registerRequests).toHaveLength(0)
  })
})
