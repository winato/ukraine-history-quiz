import { beforeEach, describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import {
  FAKE_EVENT,
  mockGetServerSession,
  resetHandlerSpec,
  signInAsUser,
  signOut,
  USER_ID,
} from '~~/tests/unit/server/handler-harness'

const { getSessionUserId, requireSessionUserId } = await import('./session')

describe('requireSessionUserId', () => {
  beforeEach(() => {
    resetHandlerSpec()
  })

  it('returns the session user id as an ObjectId', async () => {
    signInAsUser()

    const sessionUserId = await requireSessionUserId(FAKE_EVENT)

    expect(sessionUserId).toBeInstanceOf(mongoose.Types.ObjectId)
    expect(sessionUserId.equals(USER_ID)).toBe(true)
    expect(mockGetServerSession).toHaveBeenCalledWith(FAKE_EVENT)
  })

  it('responds 401 without a session', async () => {
    signOut()
    await expect(requireSessionUserId(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401, statusMessage: 'Unauthorized' })
  })
})

describe('getSessionUserId', () => {
  beforeEach(() => {
    resetHandlerSpec()
  })

  it('returns null without a session instead of throwing', async () => {
    signOut()
    await expect(getSessionUserId(FAKE_EVENT)).resolves.toBeNull()
  })

  it('returns the session user id as an ObjectId', async () => {
    signInAsUser()

    expect((await getSessionUserId(FAKE_EVENT))?.equals(USER_ID)).toBe(true)
  })
})
