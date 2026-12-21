import { AxeBuilder } from '@axe-core/playwright'
import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'
import {
  startAttemptViaApi,
  submitAttemptViaApi,
  submitAttemptWithMistakesViaApi,
  submitSessionViaApi,
} from './helpers/attempts'
import { EXAM_VARIANT_2026, submitExamAttemptViaApi } from './helpers/exams'
import { createGuestSessionViaApi, GUEST_BANNER_TITLE, test } from './helpers/guest'
import { answerQuestionsBeforeLast, correctOptionButton } from './helpers/quiz'

// WCAG 2.1 A/AA rules only: best-practice rules are advisory and would make the suite noisy
const WCAG_TAGS: ReadonlyArray<string> = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

const THEMES = ['light', 'dark'] as const

// Rule ids and offending selectors, so a failure says what to fix without opening the report
const getViolationSummaries = async (page: Page): Promise<ReadonlyArray<string>> => {
  const { violations } = await new AxeBuilder({ page }).withTags([...WCAG_TAGS]).analyze()
  return violations.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  )
}

/** Scans the current state in both themes: the page follows the emulated system setting without a reload. */
const expectNoAxeViolations = async (page: Page): Promise<void> => {
  await THEMES.reduce<Promise<void>>(async (previousScan, theme) => {
    await previousScan
    await page.emulateMedia({ colorScheme: theme })
    await expect(page.locator('html')).toHaveClass(theme)
    expect(await getViolationSummaries(page), `${theme} theme`).toEqual([])
  }, Promise.resolve())
}

// Answering up to the last question has to fit in the short e2e attempt
test.use({ launchOptions: { slowMo: 0 } })

test.describe('accessibility', () => {
  test.describe('guest pages', () => {
    const GUEST_PAGES = [
      { name: 'landing', path: '/' },
      { name: 'login', path: '/login' },
      { name: 'register', path: '/register' },
    ] as const

    GUEST_PAGES.forEach(({ name, path }) => {
      test(`${name} has no WCAG violations`, async ({ page }) => {
        await gotoHydrated(page, path)
        await expectNoAxeViolations(page)
      })
    })
  })

  test('open theme menu has no WCAG violations', async ({ page }) => {
    await gotoHydrated(page, '/')
    await page.getByRole('button', { name: 'Тема: системна' }).click()
    await expect(page.getByRole('menu')).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test('quiz history has no WCAG violations', async ({ page }) => {
    const credentials = await registerViaApi(page.request)
    await loginViaUi(page, credentials)
    // One finished attempt, so the score badge and the delete button are scanned, not just the empty state
    await submitAttemptViaApi(page.request)
    await gotoHydrated(page, '/quiz')
    await expect(page.getByRole('heading', { name: 'Ваші результати' })).toBeVisible()
    await expect(page.getByText('100%').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Робота над помилками (0)' })).toBeDisabled()
    await expectNoAxeViolations(page)
  })

  test('quiz history with mistakes to practice has no WCAG violations', async ({ page }) => {
    const credentials = await registerViaApi(page.request)
    await loginViaUi(page, credentials)
    // The 100% attempt above covers the disabled mistakes button and its hint; this one the enabled link
    await submitAttemptWithMistakesViaApi(page.request, 2)
    await gotoHydrated(page, '/quiz')
    await expect(page.getByRole('link', { name: 'Робота над помилками (2)' })).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test.describe('mode cards on /dashboard', () => {
    test('with the mistakes card disabled has no WCAG violations', async ({ page }) => {
      await loginViaUi(page, await registerViaApi(page.request))
      await expect(page.getByRole('heading', { name: 'Як будемо тренуватися?' })).toBeVisible()
      await expect(page.getByText("Тут з'являться питання, на які ви відповіли неправильно")).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('with mistakes to practise has no WCAG violations', async ({ page }) => {
      await loginViaUi(page, await registerViaApi(page.request))
      await submitAttemptWithMistakesViaApi(page.request, 2)
      await page.reload()
      await expect(page.getByText('Помилок: 2')).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })

  test('choice about an unfinished attempt of the other kind has no WCAG violations', async ({ page }) => {
    const credentials = await registerViaApi(page.request)
    await loginViaUi(page, credentials)
    await submitAttemptWithMistakesViaApi(page.request, 1)
    await startAttemptViaApi(page.request)
    await gotoHydrated(page, '/quiz/take?mode=mistakes')
    await expect(page.getByRole('heading', { name: 'У вас є незавершений тест' })).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test('quiz take page has no WCAG violations', async ({ page, request }) => {
    const credentials = await registerViaApi(request)
    await loginViaUi(page, credentials)
    await gotoHydrated(page, '/quiz/take')
    await expect(page.getByText(/^Питання 1 із/)).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test('last quiz question with the enabled submit button has no WCAG violations', async ({ page }) => {
    await loginViaUi(page, await registerViaApi(page.request))
    await gotoHydrated(page, '/quiz/take')
    await answerQuestionsBeforeLast(page)
    await correctOptionButton(page).click()
    await expect(page.getByRole('button', { name: 'Завершити тест' })).toBeEnabled()
    await expectNoAxeViolations(page)
  })

  test('results page with wrong answers has no WCAG violations', async ({ page }) => {
    await createGuestSessionViaApi(page.request)
    const { attemptId } = await submitSessionViaApi(page.request, await startAttemptViaApi(page.request), 4)
    await gotoHydrated(page, `/quiz/results/${attemptId}`)
    await expect(page.getByText('6 із 10 правильно')).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test('results page has no WCAG violations', async ({ page }) => {
    const credentials = await registerViaApi(page.request)
    await loginViaUi(page, credentials)
    // `page.request` shares the browser's cookies, so the attempt belongs to the signed-in user
    const attemptId = await submitAttemptViaApi(page.request)
    await gotoHydrated(page, `/quiz/results/${attemptId}`)
    await expect(page.getByText('10 із 10 правильно')).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test('shared result and its public page have no WCAG violations', async ({ page }) => {
    await loginViaUi(page, await registerViaApi(page.request))
    const { attemptId } = await submitSessionViaApi(page.request, await startAttemptViaApi(page.request), 4)
    await gotoHydrated(page, `/quiz/results/${attemptId}`)
    await page.getByRole('button', { name: 'Поділитися' }).click()
    const shareLinkInput = page.getByLabel('Публічне посилання на результат')
    await expect(shareLinkInput).toBeVisible()
    // Either message: the clipboard may be refused here
    await expect(page.getByRole('status').filter({ hasText: /скопі/ })).toBeVisible()
    await expectNoAxeViolations(page)

    await gotoHydrated(page, await shareLinkInput.inputValue())
    await expect(page.getByText('6 із 10 правильно')).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test('invalid share link has no WCAG violations', async ({ page }) => {
    await gotoHydrated(page, '/r/unknown')
    await expect(page.getByRole('heading', { name: 'Посилання недійсне' })).toBeVisible()
    await expectNoAxeViolations(page)
  })

  test.describe('exam', () => {
    test('exam dashboard with a result has no WCAG violations', async ({ page }) => {
      await loginViaUi(page, await registerViaApi(page.request))
      await submitExamAttemptViaApi(page.request)
      await gotoHydrated(page, '/exam')
      await expect(page.getByRole('heading', { name: 'Ваші результати' })).toBeVisible()
      await expect(page.getByText('1 / 54').first()).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('exam take page has no WCAG violations', async ({ page }) => {
      await loginViaUi(page, await registerViaApi(page.request))
      await gotoHydrated(page, `/exam/take?variant=${EXAM_VARIANT_2026}`)
      await expect(page.getByRole('heading', { name: 'Завдання 1', exact: true })).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('exam take page has no WCAG violations on a phone, with the task list collapsed and expanded', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 740 })
      await loginViaUi(page, await registerViaApi(page.request))
      await gotoHydrated(page, `/exam/take?variant=${EXAM_VARIANT_2026}`)
      const toggle = page.getByRole('button', { name: /^Відповіді:/ })
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await expectNoAxeViolations(page)

      await toggle.click()
      await expect(page.getByRole('button', { name: /^Завдання 30,/ })).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('exam finish dialog has no WCAG violations', async ({ page }) => {
      await loginViaUi(page, await registerViaApi(page.request))
      await gotoHydrated(page, `/exam/take?variant=${EXAM_VARIANT_2026}`)
      await page.getByRole('button', { name: /^Завдання 30,/ }).click()
      await page.getByRole('button', { name: 'Завершити тест' }).click()
      await expect(page.getByRole('alertdialog')).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('exam results page has no WCAG violations', async ({ page }) => {
      await loginViaUi(page, await registerViaApi(page.request))
      const attemptId = await submitExamAttemptViaApi(page.request)
      await gotoHydrated(page, `/exam/results/${attemptId}`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 / 54')
      await expectNoAxeViolations(page)
    })
  })

  test.describe('guest mode', () => {
    test('mode cards for a guest have no WCAG violations', async ({ page }) => {
      await gotoHydrated(page, '/dashboard')
      await expect(page.getByRole('link', { name: 'Увійти' })).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('landing shows the try-without-registration CTA and notice without violations', async ({ page }) => {
      await gotoHydrated(page, '/')
      await expect(page.getByRole('link', { name: 'Спробувати без реєстрації' })).toBeVisible()
      await expect(page.getByText(/Без реєстрації ми не збираємо/)).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('guest results page with the registration banner has no WCAG violations', async ({ page }) => {
      await createGuestSessionViaApi(page.request)
      const attemptId = await submitAttemptViaApi(page.request)
      await gotoHydrated(page, `/quiz/results/${attemptId}`)
      await expect(page.getByRole('heading', { name: GUEST_BANNER_TITLE })).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('second-attempt prompt has no WCAG violations', async ({ page }) => {
      await createGuestSessionViaApi(page.request)
      await submitAttemptViaApi(page.request)
      await gotoHydrated(page, '/quiz/take')
      await expect(page.getByRole('heading', { name: 'Ви вже пройшли пробний тест' })).toBeVisible()
      await expectNoAxeViolations(page)
    })

    test('expired result state has no WCAG violations', async ({ page }) => {
      await createGuestSessionViaApi(page.request)
      await gotoHydrated(page, '/quiz/results/aaaaaaaaaaaaaaaaaaaaaaaa')
      await expect(page.getByRole('heading', { name: 'Результат більше недоступний' })).toBeVisible()
      await expectNoAxeViolations(page)
    })
  })
})
