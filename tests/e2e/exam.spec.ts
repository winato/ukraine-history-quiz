import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'
import { EXAM_VARIANT_2026, startExamAttemptViaApi } from './helpers/exams'
import { E2E_EXAM_DURATION_SECONDS } from './e2e.config'

const SUBMIT_GRACE_MILLISECONDS = 5_000

// The attempt is 45 s long; the local slowMo would eat most of it
test.use({ launchOptions: { slowMo: 0 } })

const isAnswerSave = (url: string, method: string): boolean =>
  url.includes('/api/exam-attempts/') && url.endsWith('/answers') && method === 'PUT'

const waitForAnswerSave = (page: Page): Promise<unknown> =>
  page.waitForResponse((response) => isAnswerSave(response.url(), response.request().method()))

const goToTask = async (page: Page, taskNumber: number): Promise<void> => {
  await page.getByRole('button', { name: new RegExp(`^Завдання ${taskNumber},`) }).click()
  await expect(page.getByRole('heading', { name: `Завдання ${taskNumber}`, exact: true })).toBeVisible()
}

const pickGridCell = (page: Page, rowLabel: string, columnLabel: string): Promise<void> =>
  page.getByRole('radio', { name: `${rowLabel} — ${columnLabel}`, exact: true }).check()

const openExam = async (page: Page): Promise<void> => {
  await gotoHydrated(page, `/exam/take?variant=${EXAM_VARIANT_2026}`)
  await expect(page.getByRole('heading', { name: 'Завдання 1', exact: true })).toBeVisible()
}

test('a full exam: one task of each type, resume after reload, submit with blanks, partial points', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000)
  await loginViaUi(page, await registerViaApi(request))
  await page.getByRole('link', { name: 'Повний тест НМТ' }).click()
  await expect(page).toHaveURL('/exam')
  await expect(page.getByRole('link', { name: '← Режими' })).toHaveAttribute('href', '/dashboard')
  await page.getByRole('link', { name: 'Почати', exact: true }).first().click()
  // Variants are listed newest first, so the first card is 2026
  await expect(page).toHaveURL(new RegExp(`/exam/take\\?variant=${EXAM_VARIANT_2026}$`))
  await expect(page.getByRole('heading', { name: 'Завдання 1', exact: true })).toBeVisible()

  await test.step('answer one task of each type', async () => {
    // 2026 key: 1 В · 21 ВАБГ · 25 АГВБ · 28 1,2,4
    await page.getByRole('radio', { name: /^Варіант В(\s|$)/ }).check()

    await goToTask(page, 21)
    await pickGridCell(page, '1', 'В')
    await pickGridCell(page, '2', 'А')

    await goToTask(page, 25)
    await pickGridCell(page, '1', 'А')
    await pickGridCell(page, '2', 'В')
    await pickGridCell(page, '3', 'Г')
    await pickGridCell(page, '4', 'Б')

    await goToTask(page, 28)
    await page.getByRole('checkbox', { name: /^1\s*формування/ }).check()
    await page.getByRole('checkbox', { name: /^2\s*здобуття/ }).check()
    const lastSave = waitForAnswerSave(page)
    await page.getByRole('checkbox', { name: /^3\s*домінувальне/ }).check()
    await expect(page.getByRole('checkbox', { name: /^4\s*зростання/ })).toBeDisabled()
    await lastSave
  })

  await test.step('a reload resumes the attempt with the saved answers', async () => {
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Завдання 1', exact: true })).toBeVisible()
    await expect(page.getByRole('radio', { name: /^Варіант В(\s|$)/ })).toBeChecked()
    await expect(page.getByRole('button', { name: 'Завдання 21, відповідь неповна' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Завдання 25, є відповідь' })).toBeVisible()
    await goToTask(page, 28)
    await expect(page.getByRole('checkbox', { name: /^3\s*домінувальне/ })).toBeChecked()
  })

  await test.step('finishing lists the blank tasks and opens the graded results', async () => {
    await expect(page.getByRole('button', { name: 'Завершити тест' })).toHaveCount(0)
    await goToTask(page, 30)
    await page.getByRole('button', { name: 'Завершити тест' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toContainText('Без повної відповіді: 2, 3,')
    await expect(dialog).toContainText(' 21,')
    await dialog.getByRole('button', { name: 'Завершити тест' }).click()

    await expect(page).toHaveURL(/\/exam\/results\/[a-f0-9]{24}$/)
    // 1 (task 1) + 2 (two pairs of 21) + 2 (first and last of 25) + 2 (two correct marks of 28)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('7 / 54')
    await expect(page.getByRole('link', { name: 'Пройти цей варіант знову' })).toBeVisible()
  })
})

test('at 0:00 the exam locks and submits the saved answers as a timeout', async ({ page, request }) => {
  test.setTimeout((E2E_EXAM_DURATION_SECONDS + 30) * 1000)
  await loginViaUi(page, await registerViaApi(request))
  const examSession = await startExamAttemptViaApi(page.request)
  const durationMilliseconds = Date.parse(examSession.expiresAt) - Date.parse(examSession.startedAt)
  test.skip(
    durationMilliseconds > E2E_EXAM_DURATION_SECONDS * 1000,
    `The reused dev server has ${durationMilliseconds / 1000} s exams: start it with NUXT_EXAM_DURATION_SECONDS=${E2E_EXAM_DURATION_SECONDS} or stop it`,
  )

  await openExam(page)
  const answerSave = waitForAnswerSave(page)
  await page.getByRole('radio', { name: /^Варіант В(\s|$)/ }).check()
  await answerSave

  await expect(page).toHaveURL(/\/exam\/results\/[a-f0-9]{24}$/, {
    timeout: durationMilliseconds + SUBMIT_GRACE_MILLISECONDS,
  })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 / 54')
  await expect(page.getByText('Час вийшов: зараховано відповіді')).toBeVisible()
})
