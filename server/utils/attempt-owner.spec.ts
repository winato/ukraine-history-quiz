import { beforeEach, describe, expect, it, vi } from 'vitest'
import mongoose from 'mongoose'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import {
  fakeTestAttemptModel,
  getFakeAttempts,
  insertFakeAttempt,
  resetFakeModels,
} from '~~/tests/unit/server/fake-models'

const mockGetServerSession = vi.fn()
const mockConnectToDatabase = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: mockConnectToDatabase }))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))

const { claimGuestAttempts, claimGuestSession, ownerFilter, resolveAttemptOwner } = await import('./attempt-owner')

const USER_ID = new mongoose.Types.ObjectId()
const GUEST_ID = 'guest-1'
const FAKE_EVENT = {} as Parameters<typeof resolveAttemptOwner>[0]
const DUPLICATE_KEY_ERROR = Object.assign(new Error('E11000 duplicate key error'), { code: 11000 })

const withGuestCookie = (guestId: string): void => {
  nitroGlobals.getCookie.mockReturnValue('sealed-cookie')
  nitroGlobals.unsealSession.mockResolvedValue({ data: { guestId, expiresAt: '2026-03-08T10:00:00.000Z' } })
}

const withUserSession = (): void => {
  mockGetServerSession.mockResolvedValue({ user: { id: USER_ID.toString() } })
}

describe('ownerFilter', () => {
  it('scopes a user by userId and a guest by guestId only', () => {
    expect(ownerFilter({ kind: 'user', userId: USER_ID })).toEqual({ userId: USER_ID })
    expect(ownerFilter({ kind: 'guest', guestId: GUEST_ID })).toEqual({ guestId: GUEST_ID })
  })
})

describe('claimGuestAttempts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetFakeModels()
  })

  it('moves the guest\'s attempts to the user and drops guestId, leaving other guests alone', async () => {
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })
    insertFakeAttempt({ guestId: 'guest-2', status: 'completed' })

    await claimGuestAttempts(GUEST_ID, USER_ID)

    const [claimedAttempt, otherGuestAttempt] = getFakeAttempts()
    expect(claimedAttempt).toMatchObject({ userId: USER_ID })
    expect(claimedAttempt).not.toHaveProperty('guestId')
    expect(otherGuestAttempt).toMatchObject({ guestId: 'guest-2' })
    expect(otherGuestAttempt).not.toHaveProperty('userId')
  })

  it('is idempotent', async () => {
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })

    await claimGuestAttempts(GUEST_ID, USER_ID)
    await claimGuestAttempts(GUEST_ID, USER_ID)

    expect(getFakeAttempts()).toMatchObject([{ userId: USER_ID }])
  })

  it('retries without in-progress attempts when the user already has an active one (duplicate key)', async () => {
    fakeTestAttemptModel.updateMany.mockRejectedValueOnce(DUPLICATE_KEY_ERROR)
    insertFakeAttempt({ guestId: GUEST_ID, status: 'in_progress' })
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })

    await claimGuestAttempts(GUEST_ID, USER_ID)

    expect(fakeTestAttemptModel.updateMany).toHaveBeenLastCalledWith(
      { guestId: GUEST_ID, status: { $ne: 'in_progress' } },
      expect.anything(),
    )
    expect(getFakeAttempts().map((attempt) => attempt.userId?.toString())).toEqual([undefined, USER_ID.toString()])
  })

  it('rethrows other database errors', async () => {
    fakeTestAttemptModel.updateMany.mockRejectedValueOnce(new Error('connection lost'))
    await expect(claimGuestAttempts(GUEST_ID, USER_ID)).rejects.toThrow('connection lost')
  })
})

describe('claimGuestSession', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetFakeModels()
  })

  it('does nothing without a guest cookie', async () => {
    await claimGuestSession(FAKE_EVENT, USER_ID)

    expect(fakeTestAttemptModel.updateMany).not.toHaveBeenCalled()
    expect(nitroGlobals.deleteCookie).not.toHaveBeenCalled()
  })

  it('claims the guest\'s attempts and clears the cookie', async () => {
    withGuestCookie(GUEST_ID)
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })

    await claimGuestSession(FAKE_EVENT, USER_ID)

    expect(getFakeAttempts()).toMatchObject([{ userId: USER_ID }])
    expect(nitroGlobals.deleteCookie).toHaveBeenCalledWith(FAKE_EVENT, 'uhq-guest', expect.anything())
  })
})

describe('resolveAttemptOwner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetFakeModels()
    nitroGlobals.getCookie.mockReset()
    mockGetServerSession.mockResolvedValue(null)
  })

  it('answers 401 without a session and a cookie, before touching the database', async () => {
    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: true })).rejects.toMatchObject({ statusCode: 401 })
    expect(mockConnectToDatabase).not.toHaveBeenCalled()
  })

  it('answers 401 to a guest on a user-only handler', async () => {
    withGuestCookie(GUEST_ID)
    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: false })).rejects.toMatchObject({ statusCode: 401 })
  })

  it('answers 401 for a tampered cookie', async () => {
    nitroGlobals.getCookie.mockReturnValue('forged')
    nitroGlobals.unsealSession.mockRejectedValue(new Error('bad seal'))
    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: true })).rejects.toMatchObject({ statusCode: 401 })
  })

  it('resolves a guest when guests are allowed', async () => {
    withGuestCookie(GUEST_ID)

    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: true })).resolves.toEqual({
      kind: 'guest',
      guestId: GUEST_ID,
    })
    expect(mockConnectToDatabase).toHaveBeenCalledOnce()
  })

  it('resolves the user without claiming when there is no guest cookie', async () => {
    withUserSession()

    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: false })).resolves.toEqual({
      kind: 'user',
      userId: USER_ID,
    })
    expect(fakeTestAttemptModel.updateMany).not.toHaveBeenCalled()
    expect(nitroGlobals.deleteCookie).not.toHaveBeenCalled()
  })

  it('prefers the user over a guest cookie, claims the guest\'s attempts once and clears the cookie', async () => {
    withUserSession()
    withGuestCookie(GUEST_ID)
    insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })

    await expect(resolveAttemptOwner(FAKE_EVENT, { allowGuest: false })).resolves.toEqual({
      kind: 'user',
      userId: USER_ID,
    })

    expect(getFakeAttempts()).toMatchObject([{ userId: USER_ID }])
    expect(getFakeAttempts()[0]).not.toHaveProperty('guestId')
    expect(nitroGlobals.deleteCookie).toHaveBeenCalledOnce()
    expect(mockConnectToDatabase).toHaveBeenCalledOnce()
  })
})
