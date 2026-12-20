import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import type { H3Event } from 'h3'
import '~~/tests/unit/server/nitro-globals'

const mockGetServerSession = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))

const { requireSessionUserId } = await import('./session')

const FAKE_EVENT = {} as H3Event

describe('requireSessionUserId', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns the session user id as an ObjectId', async () => {
    const userId = new mongoose.Types.ObjectId()
    mockGetServerSession.mockResolvedValue({ user: { id: userId.toString() } })

    const sessionUserId = await requireSessionUserId(FAKE_EVENT)

    expect(sessionUserId).toBeInstanceOf(mongoose.Types.ObjectId)
    expect(sessionUserId.equals(userId)).toBe(true)
    expect(mockGetServerSession).toHaveBeenCalledWith(FAKE_EVENT)
  })

  it('responds 401 without a session', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(requireSessionUserId(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401, statusMessage: 'Unauthorized' })
  })
})
