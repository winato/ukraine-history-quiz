import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { submitAttemptViaApi } from './helpers/attempts'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'
import { EXAM_VARIANT_2026, submitExamAttemptViaApi } from './helpers/exams'

interface ContentEdges {
  readonly left: number
  readonly right: number
}

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 375, height: 740 },
] as const

const CONTAINER_WIDTH = 1080
const CONTAINER_PADDING = 24

const toExpectedEdges = (viewportWidth: number): ContentEdges => {
  const sideMargin = Math.max(0, (viewportWidth - CONTAINER_WIDTH) / 2) + CONTAINER_PADDING
  return { left: sideMargin, right: viewportWidth - sideMargin }
}

const getContentEdges = (container: Locator): Promise<ContentEdges> =>
  container.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect()
    const { paddingLeft, paddingRight } = getComputedStyle(element)
    return { left: left + parseFloat(paddingLeft), right: right - parseFloat(paddingRight) }
  })

const expectContainerEdges = async (page: Page, path: string, header: string, expectedEdges: ContentEdges): Promise<void> => {
  await test.step(path, async () => {
    await gotoHydrated(page, path)
    expect(await getContentEdges(page.locator(header))).toEqual(expectedEdges)
    expect(await getContentEdges(page.locator('main'))).toEqual(expectedEdges)
    const overflowWidth = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflowWidth).toBe(0)
  })
}

VIEWPORTS.forEach(({ name, width, height }) => {
  test(`header and content keep the same edges on every page (${name})`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height })
    const expectedEdges = toExpectedEdges(width)

    await expectContainerEdges(page, '/', 'header', expectedEdges)

    await loginViaUi(page, await registerViaApi(page.request))
    const attemptId = await submitAttemptViaApi(page.request)
    const examAttemptId = await submitExamAttemptViaApi(page.request)
    const paths: ReadonlyArray<string> = [
      '/dashboard',
      '/quiz',
      '/quiz/take',
      `/quiz/results/${attemptId}`,
      '/exam',
      `/exam/take?variant=${EXAM_VARIANT_2026}`,
      `/exam/results/${examAttemptId}`,
    ]
    await paths.reduce<Promise<void>>(async (previousPages, path) => {
      await previousPages
      await expectContainerEdges(page, path, '.app-header__inner', expectedEdges)
    }, Promise.resolve())
  })
})
