import { test, expect } from '@playwright/test'
import { loginViaUi, registerViaApi } from './helpers/auth'

test.describe('Logout', () => {
  test('signs out from the dashboard and blocks access to /quiz afterwards', async ({
    page,
    request,
  }) => {
    const credentials = await registerViaApi(request)
    await loginViaUi(page, credentials)

    await page.getByRole('button', { name: 'Вийти' }).click()
    await expect(page).toHaveURL('/login')

    // A fresh navigation proves the session cookie is gone, not just that the client redirected
    await page.goto('/quiz')
    await expect(page).toHaveURL('/login')
  })
})
