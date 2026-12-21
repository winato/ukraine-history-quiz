import { test, expect } from '@playwright/test'
import mongoose from 'mongoose'
import { Question } from '../../server/models/Question'
import { TestAttempt } from '../../server/models/TestAttempt'
import { User } from '../../server/models/User'
import { backfillLegacyAttempts } from '../../server/scripts/backfill-attempts.core'
import { E2E_MONGODB_URI } from './e2e.config'
import { gotoHydrated, loginViaUi, registerViaApi } from './helpers/auth'

// The backfill covers the whole collection, so the two tests would see each other's attempts
test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  await mongoose.connect(E2E_MONGODB_URI)
})

test.afterAll(async () => {
  await mongoose.disconnect()
})

// Here rather than in the unit tests: the backfill is a MongoDB update pipeline, and only e2e has a real database
test('the backfill completes an attempt saved by an old version, so it shows in the history', async ({ page, request }) => {
  const credentials = await registerViaApi(request)
  const user = await User.findOne({ email: credentials.email }).orFail()
  const questions = await Question.find().limit(2)
  const questionIds = questions.map((question) => question._id)
  const attemptId = new mongoose.Types.ObjectId()
  const legacyAttempt = {
    _id: attemptId,
    userId: user._id,
    answers: questionIds.map((questionId, answerIndex) => ({
      questionId,
      selectedOptionIndex: answerIndex,
      isCorrect: answerIndex === 0,
    })),
    score: 1,
    totalQuestions: 2,
    completedAt: new Date('2026-01-15T10:30:00.000Z'),
  }
  // Through the driver: the model would reject the old shape
  await TestAttempt.collection.insertOne(legacyAttempt)
  const readAttempt = () => TestAttempt.collection.findOne({ _id: attemptId })

  await test.step('a dry run only counts', async () => {
    const dryRunReport = await backfillLegacyAttempts({ shouldApply: false })
    expect(dryRunReport.fixableCount).toBeGreaterThanOrEqual(1)
    expect(dryRunReport.updatedCount).toBe(0)
    expect(await readAttempt()).toEqual(legacyAttempt)
  })

  await test.step('applying adds the missing fields and keeps the rest', async () => {
    await backfillLegacyAttempts({ shouldApply: true })
    expect(await readAttempt()).toEqual({
      ...legacyAttempt,
      status: 'completed',
      finishReason: 'submitted',
      mode: 'random',
      questionIds,
    })
  })

  await test.step('running it again finds nothing to do', async () => {
    expect(await backfillLegacyAttempts({ shouldApply: true })).toMatchObject({ fixableCount: 0, updatedCount: 0 })
  })

  await test.step('the attempt is in the history and opens', async () => {
    await loginViaUi(page, credentials)
    await gotoHydrated(page, '/quiz')
    await page.getByRole('link', { name: /1 \/ 2 правильно/ }).click()
    await expect(page).toHaveURL(`/quiz/results/${attemptId.toString()}`)
    await expect(page.getByText('50%')).toBeVisible()
  })
})

test('the backfill leaves active attempts without a finish reason and reports what it cannot fix', async () => {
  const userId = new mongoose.Types.ObjectId()
  const activeAttempt = {
    _id: new mongoose.Types.ObjectId(),
    userId,
    status: 'in_progress',
    questionIds: [new mongoose.Types.ObjectId()],
    startedAt: new Date(),
    expiresAt: new Date(),
    answers: [],
  }
  const ungradedAttempt = { _id: new mongoose.Types.ObjectId(), userId, answers: [] }
  await TestAttempt.collection.insertMany([activeAttempt, ungradedAttempt])

  try {
    const { unfixableIds } = await backfillLegacyAttempts({ shouldApply: true })
    expect(unfixableIds).toEqual([ungradedAttempt._id.toString()])
    expect(await TestAttempt.collection.findOne({ _id: activeAttempt._id })).toEqual({ ...activeAttempt, mode: 'random' })
    expect(await TestAttempt.collection.findOne({ _id: ungradedAttempt._id })).toEqual(ungradedAttempt)
  } finally {
    await TestAttempt.collection.deleteMany({ userId })
  }
})
