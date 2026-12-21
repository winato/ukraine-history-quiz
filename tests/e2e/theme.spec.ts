import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'

type Theme = 'light' | 'dark'

const BODY_BACKGROUND: Record<Theme, string> = {
  light: 'rgb(255, 255, 255)',
  dark: 'rgb(15, 23, 42)',
}

const OPTION_NAMES: Record<Theme, string> = { light: 'Світла', dark: 'Темна' }
const BUTTON_NAMES: Record<Theme, string> = { light: 'Тема: світла', dark: 'Тема: темна' }

const themeButton = (page: Page): Locator => page.getByRole('button', { name: /^Тема: / })

const expectTheme = async (page: Page, theme: Theme): Promise<void> => {
  await expect(page.locator('body')).toHaveCSS('background-color', BODY_BACKGROUND[theme])
}

const pickTheme = async (page: Page, theme: Theme): Promise<void> => {
  await themeButton(page).click()
  await page.getByRole('menuitemradio', { name: OPTION_NAMES[theme], exact: true }).click()
}

/** Records the body background in every frame from the first one on, to catch a flash of the other theme. */
const recordPaintedBackgrounds = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    const paintedBackgrounds = new Set<string>()
    Object.assign(window, { paintedBackgrounds })
    const recordFrame = (): void => {
      // Before the stylesheets are in, there is nothing to paint yet
      if (document.body && getComputedStyle(document.documentElement).getPropertyValue('--color-page')) {
        paintedBackgrounds.add(getComputedStyle(document.body).backgroundColor)
      }
      requestAnimationFrame(recordFrame)
    }
    recordFrame()
  })
}

const getPaintedBackgrounds = (page: Page): Promise<ReadonlyArray<string>> =>
  page.evaluate(() => [...(window as unknown as { paintedBackgrounds: Set<string> }).paintedBackgrounds])

test.describe('theme', () => {
  test('a first visit follows the system setting and its changes, and stores nothing', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await recordPaintedBackgrounds(page)
    await gotoHydrated(page, '/')

    await expectTheme(page, 'dark')
    await expect(page.getByRole('button', { name: 'Тема: системна' })).toBeVisible()
    expect(await getPaintedBackgrounds(page)).toEqual([BODY_BACKGROUND.dark])

    await page.emulateMedia({ colorScheme: 'light' })
    await expectTheme(page, 'light')

    const cookies = await page.context().cookies()
    expect(cookies.map((cookie) => cookie.name)).not.toContain('uhq-theme')
  })

  const MANUAL_CHOICES: ReadonlyArray<{ readonly chosen: Theme; readonly system: Theme }> = [
    { chosen: 'light', system: 'dark' },
    { chosen: 'dark', system: 'light' },
  ]

  MANUAL_CHOICES.forEach(({ chosen, system }) => {
    test(`a chosen ${chosen} theme wins over the ${system} system one and survives a reload`, async ({ page }) => {
      const hydrationWarnings: Array<string> = []
      page.on('console', (message) => {
        if (/hydration/i.test(message.text())) hydrationWarnings.push(message.text())
      })

      await page.emulateMedia({ colorScheme: system })
      await gotoHydrated(page, '/login')
      await pickTheme(page, chosen)
      await expectTheme(page, chosen)

      await recordPaintedBackgrounds(page)
      await page.reload()
      await page.waitForLoadState('networkidle')
      await expectTheme(page, chosen)
      await expect(page.getByRole('button', { name: BUTTON_NAMES[chosen] })).toBeVisible()
      expect(await getPaintedBackgrounds(page)).toEqual([BODY_BACKGROUND[chosen]])
      expect(hydrationWarnings).toEqual([])
    })
  })

  test('the server already renders the name of the chosen theme', async ({ page }) => {
    await gotoHydrated(page, '/')
    await pickTheme(page, 'dark')
    const pageResponse = await page.request.get('/')
    expect(await pageResponse.text()).toContain('aria-label="Тема: темна"')
  })

  test('the menu works with the keyboard and lies above the page content', async ({ page }) => {
    await loginViaUi(page, await registerViaApi(page.request))
    await themeButton(page).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menuitemradio', { name: 'Системна' })).toBeFocused()

    // `trial` checks that the option would get the click, i.e. nothing covers it
    await page.getByRole('menuitemradio', { name: 'Темна', exact: true }).click({ trial: true })

    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toBeHidden()
    await expect(themeButton(page)).toBeFocused()

    await page.keyboard.press('Enter')
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await expectTheme(page, 'dark')
    await expect(themeButton(page)).toBeFocused()

    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('menu')).toBeHidden()
  })
})
