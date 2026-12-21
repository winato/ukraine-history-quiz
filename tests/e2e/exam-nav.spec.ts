import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'
import { EXAM_VARIANT_2026 } from './helpers/exams'

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

const WIDTHS: ReadonlyArray<number> = [320, 375, 768, 900, 1280]
// One task of each type
const TASK_NUMBERS: ReadonlyArray<number> = [1, 21, 25, 28]
const SIDEBAR_MIN_WIDTH = 900
const HEADER_HEIGHT = 64
const MAIN_PADDING = 32

// The attempt is 45 s long; the local slowMo would eat most of it
test.use({ launchOptions: { slowMo: 0 } })

const getNav = (page: Page): Locator => page.getByRole('navigation', { name: 'Навігація по завданнях' })
const getCard = (page: Page): Locator => page.locator('.exam-task-card')
const getToggle = (page: Page): Locator => page.getByRole('button', { name: /^Відповіді:/ })
const getTaskButton = (page: Page, taskNumber: number): Locator =>
  page.getByRole('button', { name: new RegExp(`^Завдання ${taskNumber},`) })

const getBox = async (locator: Locator): Promise<Box> => {
  const box = await locator.boundingBox()
  if (!box) throw new Error('The element is not rendered')
  return box
}

const getOverflowWidth = (locator: Locator): Promise<number> =>
  locator.evaluate((element) => element.scrollWidth - element.clientWidth)

const openExam = async (page: Page, width: number, height: number): Promise<void> => {
  await page.setViewportSize({ width, height })
  await loginViaUi(page, await registerViaApi(page.request))
  await gotoHydrated(page, `/exam/take?variant=${EXAM_VARIANT_2026}`)
  await expect(page.getByRole('heading', { name: 'Завдання 1', exact: true })).toBeVisible()
}

const goToTask = async (page: Page, taskNumber: number): Promise<void> => {
  await getTaskButton(page, taskNumber).click()
  await expect(page.getByRole('heading', { name: `Завдання ${taskNumber}`, exact: true })).toBeVisible()
}

const scrollToBottom = (page: Page): Promise<void> =>
  page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))

test('on a wide screen the navigator is a sticky sidebar right of the task', async ({ page }) => {
  await openExam(page, 1280, 800)
  await expect(getToggle(page)).toBeHidden()

  const cardBox = await getBox(getCard(page))
  const navBox = await getBox(getNav(page))
  expect(cardBox.y).toBe(HEADER_HEIGHT + MAIN_PADDING)
  expect(navBox.y).toBe(cardBox.y)
  expect(navBox.x).toBeGreaterThan(cardBox.x + cardBox.width)

  const hiddenHeight = await getNav(page).evaluate((element) => element.scrollHeight - element.clientHeight)
  expect(hiddenHeight).toBe(0)

  await goToTask(page, 21)
  await expect(getTaskButton(page, 21)).toBeFocused()
  // Low enough for the task to scroll, whatever its length
  await page.setViewportSize({ width: 1280, height: 640 })
  await scrollToBottom(page)
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await expect(getNav(page)).toBeInViewport({ ratio: 1 })
})

test('in a low window the sidebar scrolls inside itself to the last task', async ({ page }) => {
  await openExam(page, 900, 400)
  await scrollToBottom(page)
  await expect(getNav(page)).toBeInViewport({ ratio: 1 })
  await goToTask(page, 30)
  await expect(getTaskButton(page, 30)).toBeInViewport({ ratio: 1 })
})

test('on a phone the navigator is one row that expands above the task', async ({ page }) => {
  await openExam(page, 375, 740)
  const toggle = getToggle(page)
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(getTaskButton(page, 30)).toBeHidden()
  expect((await getBox(getNav(page))).height).toBe(48)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const navBox = await getBox(getNav(page))
  expect((await getBox(getCard(page))).y).toBeGreaterThan(navBox.y + navBox.height)

  await goToTask(page, 30)
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(toggle).toBeFocused()
  await expect(getTaskButton(page, 30)).toBeHidden()
})

test('no task type makes the page scroll sideways, and each fits the card next to the sidebar', async ({ page }) => {
  await openExam(page, 1280, 800)
  await TASK_NUMBERS.reduce<Promise<void>>(async (previousTasks, taskNumber) => {
    await previousTasks
    await page.setViewportSize({ width: 1280, height: 800 })
    await goToTask(page, taskNumber)
    await WIDTHS.reduce<Promise<void>>(async (previousWidths, width) => {
      await previousWidths
      await test.step(`task ${taskNumber} at ${width}px`, async () => {
        await page.setViewportSize({ width, height: 800 })
        expect(await getOverflowWidth(page.locator('html'))).toBe(0)
        if (width >= SIDEBAR_MIN_WIDTH) expect(await getOverflowWidth(getCard(page))).toBe(0)
      })
    }, Promise.resolve())
  }, Promise.resolve())
})

test('the task card does not move when the task replaces the skeleton', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await loginViaUi(page, await registerViaApi(page.request))

  const expectSamePlace = async (width: number): Promise<void> => {
    await page.setViewportSize({ width, height: 800 })
    const { promise: startReleased, resolve: releaseStart } = Promise.withResolvers<undefined>()
    await page.route('**/api/exams/*/start', async (route) => {
      await startReleased
      await route.continue()
    })
    // Not `gotoHydrated`: the held request keeps the network busy
    await page.goto(`/exam/take?variant=${EXAM_VARIANT_2026}`)
    const toPlace = ({ x, y, width: boxWidth }: Box) => ({ x, y, width: boxWidth })
    const skeletonPlace = toPlace(await getBox(page.locator('.exam-take__skeleton--task')))
    releaseStart(undefined)
    await expect(getCard(page)).toBeVisible()
    expect(toPlace(await getBox(getCard(page)))).toEqual(skeletonPlace)
    await page.unroute('**/api/exams/*/start')
  }

  await expectSamePlace(1280)
  await expectSamePlace(375)
})
