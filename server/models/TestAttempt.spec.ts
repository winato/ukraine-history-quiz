import { describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import { TestAttempt } from './TestAttempt'

const buildAttempt = (ownerFields: Record<string, unknown>) =>
  new TestAttempt({
    status: 'in_progress',
    questionIds: [new mongoose.Types.ObjectId()],
    startedAt: new Date('2026-03-01T10:00:00.000Z'),
    expiresAt: new Date('2026-03-01T10:10:00.000Z'),
    ...ownerFields,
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
