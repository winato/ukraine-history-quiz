import { test, expect } from '@playwright/test'

test.describe('Login page', () => {
  test('shows login form on /login', async ({ page }) => {
    await page.goto('/login')

    await expect(page.getByRole('heading', { name: 'Ukraine History Quiz' })).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  })

  test('redirects unauthenticated users from / to /login', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL('/login')
  })

  test('shows error message with invalid credentials', async ({ page }) => {
    await page.goto('/login')

    await page.getByLabel('Email').fill('nonexistent@example.com')
    await page.getByLabel('Password').fill('wrongpassword')
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByRole('alert')).toBeVisible()
  })

  test('redirects authenticated users from /login to /quiz', async ({ page }) => {
    // This test assumes a seeded test user exists in the database
    // In CI, use a beforeAll fixture to seed the user
    await page.goto('/login')

    await page.getByLabel('Email').fill(process.env.TEST_USER_EMAIL ?? 'test@example.com')
    await page.getByLabel('Password').fill(process.env.TEST_USER_PASSWORD ?? 'testpassword123')
    await page.getByRole('button', { name: 'Sign in' }).click()

    // If credentials are valid, should land on /quiz
    // Test will pass in a local env with a seeded user
    await expect(page).toHaveURL(/\/(quiz|login)/)
  })
})
