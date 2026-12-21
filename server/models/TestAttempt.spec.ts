import { describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import { TestAttempt } from './TestAttempt'

const buildAttempt = (attemptFields: Record<string, unknown>) =>
  new TestAttempt({
    status: 'in_progress',
    mode: 'random',
    questionIds: [new mongoose.Types.ObjectId()],
    startedAt: new Date('2026-03-01T10:00:00.000Z'),
    expiresAt: new Date('2026-03-01T10:10:00.000Z'),
    ...attemptFields,
  })

// `validate()` only runs the schema: no connection needed
describe('TestAttempt owner validation', () => {
  it.each([
    ['a user', { userId: new mongoose.Types.ObjectId() }],
    ['a guest', { guestId: 'guest-1' }],
  ])('accepts an attempt owned by %s', async (_owner, ownerFields) => {
    await expect(buildAttempt(ownerFields).validate()).resolves.toBeUndefined()
  })

  it.each([
    ['no owner', {}],
    ['both a user and a guest', { userId: new mongoose.Types.ObjectId(), guestId: 'guest-1' }],
  ])('rejects an attempt with %s', async (_owner, ownerFields) => {
    await expect(buildAttempt(ownerFields).validate()).rejects.toMatchObject({
      errors: { userId: expect.objectContaining({ message: expect.stringContaining('exactly one') }) },
    })
  })
})

describe('TestAttempt required fields', () => {
  const OWNER = { userId: new mongoose.Types.ObjectId() }

  it('needs a mode', async () => {
    await expect(buildAttempt({ ...OWNER, mode: undefined }).validate()).rejects.toMatchObject({
      errors: { mode: expect.anything() },
    })
  })

  it('needs the grading result once completed, not before', async () => {
    const completionFields = { finishReason: 'submitted', score: 3, totalQuestions: 10, completedAt: new Date() }
    await expect(buildAttempt({ ...OWNER, status: 'completed', ...completionFields }).validate()).resolves.toBeUndefined()

    const validation = buildAttempt({ ...OWNER, status: 'completed' }).validate()
    await expect(validation).rejects.toMatchObject({
      errors: Object.fromEntries(Object.keys(completionFields).map((field) => [field, expect.anything()])),
    })
  })
})
