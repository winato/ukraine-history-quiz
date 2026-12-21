import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { saveAllAnswersViaApi, startAttemptViaApi, submitAttemptViaApi } from './helpers/attempts'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'
import { EXAM_VARIANT_2026, submitExamAttemptViaApi } from './helpers/exams'
import { expectQuestion, QUESTIONS_PER_TEST } from './helpers/quiz'

interface ContentEdges {
  readonly left: number
  readonly right: number
}

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 375, height: 740 },
] as const

const PHONE_WIDTHS: ReadonlyArray<number> = [320, 360, 375]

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

const expectNoSidewaysScroll = async (page: Page): Promise<void> => {
  const overflowWidth = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflowWidth).toBe(0)
}

const expectContainerEdges = async (page: Page, path: string, header: string, expectedEdges: ContentEdges): Promise<void> => {
  await test.step(path, async () => {
    await gotoHydrated(page, path)
    expect(await getContentEdges(page.locator(header))).toEqual(expectedEdges)
    expect(await getContentEdges(page.locator('main'))).toEqual(expectedEdges)
    await expectNoSidewaysScroll(page)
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

const LAST_QUESTION_CASES = [
  { name: 'with unanswered questions', hasAllAnswers: false },
  { name: 'with every question answered', hasAllAnswers: true },
] as const

LAST_QUESTION_CASES.forEach(({ name, hasAllAnswers }) => {
  test(`the last quiz question's buttons stay inside the card on phones (${name})`, async ({ page }) => {
    await loginViaUi(page, await registerViaApi(page.request))
    const attemptSession = await startAttemptViaApi(page.request)
    if (hasAllAnswers) await saveAllAnswersViaApi(page.request, attemptSession)

    await gotoHydrated(page, '/quiz/take')
    await page.getByRole('button', { name: new RegExp(`^Питання ${QUESTIONS_PER_TEST},`) }).click()
    await expectQuestion(page, QUESTIONS_PER_TEST)
    await expect(page.getByRole('button', { name: /^Без відповіді:/ })).toHaveCount(hasAllAnswers ? 0 : 1)

    await PHONE_WIDTHS.reduce<Promise<void>>(async (previousWidths, width) => {
      await previousWidths
      await test.step(`${width}px`, async () => {
        await page.setViewportSize({ width, height: 740 })
        const cardEdges = await getContentEdges(page.locator('.quiz-question-card'))
        const submitEdges = await page
          .getByRole('button', { name: 'Завершити тест' })
          .evaluate((element) => {
            const { left, right } = element.getBoundingClientRect()
            return { left, right }
          })
        // Half a pixel of tolerance for fractional text widths
        expect(submitEdges.left).toBeGreaterThanOrEqual(cardEdges.left - 0.5)
        expect(submitEdges.right).toBeLessThanOrEqual(cardEdges.right + 0.5)
        await expectNoSidewaysScroll(page)
      })
    }, Promise.resolve())
  })
})

test("the last exam task's buttons stay inside the card on phones", async ({ page }) => {
  await loginViaUi(page, await registerViaApi(page.request))
  await gotoHydrated(page, `/exam/take?variant=${EXAM_VARIANT_2026}`)
  await page.getByRole('button', { name: /^Завдання 30,/ }).click()
  const finishButton = page.getByRole('button', { name: 'Завершити тест' })
  await expect(finishButton).toBeVisible()

  await PHONE_WIDTHS.reduce<Promise<void>>(async (previousWidths, width) => {
    await previousWidths
    await test.step(`${width}px`, async () => {
      await page.setViewportSize({ width, height: 740 })
      const cardEdges = await getContentEdges(page.locator('.exam-task-card'))
      const backButtonBox = await page.getByRole('button', { name: 'Назад', exact: true }).boundingBox()
      const finishButtonBox = await finishButton.boundingBox()
      if (!backButtonBox || !finishButtonBox) throw new Error('The exam controls are not rendered')
      // Half a pixel of tolerance for fractional text widths
      expect(backButtonBox.x).toBeGreaterThanOrEqual(cardEdges.left - 0.5)
      expect(finishButtonBox.x + finishButtonBox.width).toBeLessThanOrEqual(cardEdges.right + 0.5)
      await expectNoSidewaysScroll(page)
    })
  }, Promise.resolve())
})

test('take page headers fit the timer and the theme button on one line at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await loginViaUi(page, await registerViaApi(page.request))

  const expectHeaderFits = async (path: string): Promise<void> => {
    await gotoHydrated(page, path)
    await expect(page.getByRole('timer')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Тема: / })).toBeInViewport({ ratio: 1 })
    const { left, right } = await getContentEdges(page.locator('.app-header__inner'))
    expect({ left, right }).toEqual(toExpectedEdges(360))
    const headerBox = await page.locator('.app-header').boundingBox()
    expect(headerBox?.height).toBeLessThan(70)
    await expectNoSidewaysScroll(page)
  }

  await expectHeaderFits('/quiz/take')
  await expectHeaderFits(`/exam/take?variant=${EXAM_VARIANT_2026}`)
})

test('a guest header without a back link keeps the theme menu on a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await gotoHydrated(page, '/quiz/results/aaaaaaaaaaaaaaaaaaaaaaaa')
  await page.getByRole('button', { name: /^Тема: / }).click()
  await expect(page.getByRole('menu')).toBeInViewport({ ratio: 1 })
})
